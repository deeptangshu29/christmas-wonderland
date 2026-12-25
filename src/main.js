
import './style.css';
import { supabase } from './lib/supabase.js';

import * as THREE from 'three';
import gsap from 'gsap';

import { createScene } from './scene/setup.js';
import { createTree } from './scene/tree.js';
import { createOrnaments } from './scene/ornaments.js';
import { createFairyLights } from './scene/lights.js';
import { createSnow } from './scene/snow.js';
import { createEnvironment } from './scene/environment.js';
import { createParticleEffects } from './scene/particles.js';
import { createAmbientParticles } from './scene/ambientParticles.js';

function logAppError(context, error) {
  if (import.meta.env.DEV && error !== undefined) {
    console.error(context, error);
  } else {
    console.error(context);
  }
}

// --------------------------------------------------
// 1. INITIALIZE SCENE
// --------------------------------------------------

const { scene, camera, renderer, controls } = createScene();
const changeMusicButton = document.getElementById('change-music');
const messageInput = document.getElementById('guest-message');
const messageCount = document.getElementById('guest-message-count');

messageInput.addEventListener('input', () => {
  const count = messageInput.value.length;
  messageCount.textContent = `${count} / 150 characters`;
});

const {
  presents,
  update: updateEnvironment
} = createEnvironment(scene);
// Hide presents before the experience begins
presents.forEach((present) => {
  present.scale.set(0.001, 0.001, 0.001);
});

const { tree, star } = createTree(scene);

// Prepare tree for cinematic reveal
tree.scale.set(1, 0.001, 1);

const ornaments = createOrnaments(tree);
const fairyLights = createFairyLights(tree);

const { update: updateSnow } = createSnow(scene);

const {
  burst: burstParticles,
  update: updateParticles
} = createParticleEffects(scene);

const {
  update: updateAmbientParticles
} = createAmbientParticles(scene);

// Star lighting
const starLight = new THREE.PointLight(0xffc45c, 38, 15);
starLight.position.set(0, 8.2, 0);
scene.add(starLight);


// --------------------------------------------------
// 2. CINEMATIC INTRO
// --------------------------------------------------

const introScreen = document.getElementById('intro-screen');
const loadingScreen = document.getElementById('loading-screen');
const introContent = document.querySelector('.intro-content');
const beginButton = document.getElementById('begin-experience');
const beginButtonLabel = beginButton.textContent.trim();

const soundButton = document.getElementById('sound-toggle');

const surpriseMessage = document.getElementById('surprise-message');
const closeSurprise = document.getElementById('close-surprise');

let experienceStarted = false;
let autoStartTimer = null;

function startAutoStartCountdown() {
  let secondsRemaining = 5;
  beginButton.textContent = `${beginButtonLabel} (${secondsRemaining})`;

  autoStartTimer = window.setInterval(() => {
    secondsRemaining -= 1;

    if (secondsRemaining === 0) {
      window.clearInterval(autoStartTimer);
      autoStartTimer = null;

      attemptAutoPlay();
      beginButton.click();

      return;
    }

    beginButton.textContent = `${beginButtonLabel} (${secondsRemaining})`;
  }, 1000);
}

// Prepare shaders before showing the intro
async function prepareExperience() {
  try {
    await renderer.compileAsync(scene, camera);
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn('Shader preparation encountered an issue:', error);
    } else {
      console.warn('Shader preparation encountered an issue.');
    }
  } finally {
    await musicPreparation;

    loadingScreen.classList.add('hidden');
  }
}

prepareExperience().then(() => {
  if (!experienceStarted) {
    startAutoStartCountdown();
  }
});

// Animate intro text when the page loads
gsap.fromTo(
  introContent,
  {
    opacity: 0,
    y: 35
  },
  {
    opacity: 1,
    y: 0,
    duration: 1.8,
    ease: 'power3.out',
    delay: 0.4
  }
);



// --------------------------------------------------
// 3. SOUND ENGINE
// --------------------------------------------------


// --------------------------------------------------
// 3. SOUND ENGINE
// --------------------------------------------------

let audioContext = null;
let soundEnabled = true;
let lastTrackIndex = -1;

let musicTracks = [];
let musicTracksPromise = null;
let musicStarted = false;

const musicPlayer = new Audio();
musicPlayer.volume = 0.4;
musicPlayer.preload = 'auto';

soundButton.textContent = 'SOUND: ON';

async function loadMusicTracks() {
  if (!musicTracksPromise) {
    musicTracksPromise = (async () => {
      const response = await fetch(
        `${import.meta.env.BASE_URL}music/tracks.json`
      );

      if (!response.ok) {
        throw new Error(`Music track list request failed: ${response.status}`);
      }

      const tracks = await response.json();

      if (
        !Array.isArray(tracks) ||
        !tracks.every((track) => typeof track === 'string')
      ) {
        throw new Error('Music track list has an invalid format.');
      }

      if (tracks.length === 0) {
        throw new Error('No audio tracks were found in public/music.');
      }

      musicTracks = tracks.map(
        (track) =>
          `${import.meta.env.BASE_URL}music/${encodeURIComponent(track)}`
      );
    })().catch((error) => {
      musicTracksPromise = null;
      throw error;
    });
  }

  await musicTracksPromise;
}

function selectRandomTrack() {
  if (musicTracks.length === 0) {
    throw new Error('No music tracks available.');
  }

  const availableIndices = musicTracks
    .map((_, index) => index)
    .filter((index) => index !== lastTrackIndex);

  const nextIndex = availableIndices.length
    ? availableIndices[Math.floor(Math.random() * availableIndices.length)]
    : 0;

  lastTrackIndex = nextIndex;
  musicPlayer.src = musicTracks[nextIndex];
  musicPlayer.load();
}

// Prepare the playlist before the experience starts.
const musicPreparation = loadMusicTracks()
  .then(() => {
    selectRandomTrack();
  })
  .catch((error) => {
    logAppError('Could not prepare music playlist.', error);
  });

// Attempt autoplay as soon as the tree and playlist are ready.
async function attemptAutoPlay() {
  if (!soundEnabled || !musicPlayer.src || musicStarted) return;

  try {
    await musicPlayer.play();
    musicStarted = true;
    soundButton.textContent = 'SOUND: ON';
  } catch (error) {
    if (error.name === 'NotAllowedError') {
      soundButton.textContent = 'CLICK FOR SOUND';
    } else {
      logAppError('Automatic music playback failed.', error);
    }
  }
}

async function startSound() {
  musicStarted = true;
  soundButton.textContent = 'SOUND: ON';

  if (!soundEnabled) return;

  if (musicPlayer.paused) {
    try {
      if (!musicPlayer.src) return;

      if (!audioContext) {
        audioContext = new window.AudioContext();
      }

      const playbackPromise = musicPlayer.play();
      const resumePromise = audioContext.resume();

      await Promise.all([playbackPromise, resumePromise]);

      musicStarted = true;
    } catch (error) {
      logAppError('Could not start music playback.', error);
    }
  } else if (audioContext && audioContext.state === 'suspended') {
    await audioContext.resume();
  }
}

function stopSound() {
  soundEnabled = false;
  musicStarted = false;

  musicPlayer.pause();

  if (audioContext) {
    audioContext.suspend();
  }

  soundButton.textContent = 'SOUND: OFF';
}

function playRandomTrack() {
  if (!soundEnabled || musicTracks.length === 0) return;

  try {
    musicPlayer.pause();
    musicPlayer.currentTime = 0;

    musicStarted = false;
    selectRandomTrack();

    startSound();
  } catch (error) {
    logAppError('Could not change music.', error);
  }
}

musicPlayer.addEventListener('ended', () => {
  if (soundEnabled) {
    playRandomTrack();
  }
});

function playBell(frequency, duration = 0.5) {
  if (!audioContext || !soundEnabled) return;

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;

  const now = audioContext.currentTime;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.06, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    now + duration
  );

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start(now);
  oscillator.stop(now + duration);
}

// Retry playback on the first genuine visitor interaction.
function handleFirstInteraction(event) {
  if (!soundEnabled) return;

  if (
    event.target.closest?.('#sound-toggle, #change-music')
  ) {
    return;
  }

  startSound();

  document.removeEventListener('pointerdown', handleFirstInteraction);
  document.removeEventListener('keydown', handleFirstInteraction);
}

document.addEventListener('pointerdown', handleFirstInteraction);
document.addEventListener('keydown', handleFirstInteraction);

soundButton.addEventListener('click', () => {
  if (soundEnabled && musicStarted) {
    stopSound();
  } else {
    soundEnabled = true;
    soundButton.textContent = 'SOUND: ON';
    startSound();
  }
});

let changingMusic = false;

changeMusicButton.addEventListener('click', async () => {
  if (changingMusic) return;

  changingMusic = true;

  try {
    if (!soundEnabled) {
      soundEnabled = true;
      soundButton.textContent = 'SOUND: ON';
    }

    if (!musicStarted) {
      await startSound();
    } else {
      playRandomTrack();
    }
  } finally {
    changingMusic = false;
  }
});

// --------------------------------------------------
// 4. ENTER THE EXPERIENCE
// --------------------------------------------------

beginButton.addEventListener('click', (event) => {
  if (experienceStarted) return;

  experienceStarted = true;
  if (autoStartTimer !== null) {
    window.clearInterval(autoStartTimer);
    autoStartTimer = null;
  }
  beginButton.textContent = 'ENTERING...';

  if (event.isTrusted && soundEnabled && !musicStarted) {
    startSound();
  }

  // Reveal the 3D scene
  gsap.to(introScreen, {
    opacity: 0,
    duration: 1.8,
    ease: 'power2.inOut',
    onComplete: () => {
      introScreen.classList.add('hidden');
    }
  });

  // Cinematic camera reveal
  gsap.to(camera.position, {
    x: 9,
    y: 6.5,
    z: 13,
    duration: 3.5,
    delay: 0.2,
    ease: 'power3.inOut'
  });

  gsap.to(controls.target, {
    x: 0,
    y: 4,
    z: 0,
    duration: 3.5,
    delay: 0.2,
    ease: 'power3.inOut'
  });

  // Reveal the Christmas tree
  gsap.to(tree.scale, {
    y: 1,
    duration: 2.2,
    ease: 'elastic.out(1, 0.65)',
    delay: 0.3
  });

  // Reveal presents one after another
  presents.forEach((present, index) => {
    gsap.to(present.scale, {
      x: 1,
      y: 1,
      z: 1,
      duration: 0.8,
      delay: 0.8 + index * 0.18,
      ease: 'back.out(1.7)'
    });
  });

});

// --------------------------------------------------
// 5. ORNAMENT AND STAR INTERACTIONS
// --------------------------------------------------

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let hoveredOrnament = null;
let hoveredGift = null;
let pointerDownPosition = null;
let pointerMoved = false;

const DRAG_THRESHOLD = 8;

const giftMessages = [
  {
    title: 'A Gift of Joy',
    message: 'May your Christmas be filled with laughter, warmth, and beautiful memories.'
  },
  {
    title: 'A Gift of Hope',
    message: 'May the coming year bring new beginnings and wonderful possibilities.'
  },
  {
    title: 'A Gift of Peace',
    message: 'May your heart find peace and your home be filled with happiness.'
  },
  {
    title: 'A Gift of Wonder',
    message: 'Never lose the magic of little things. Merry Christmas!'
  }
];

function getPointerCoordinates(event) {
  const rect = renderer.domElement.getBoundingClientRect();

  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
}

function findOrnament(event) {
  getPointerCoordinates(event);

  const hits = raycaster.intersectObjects(ornaments);

  return hits.length ? hits[0].object : null;
}


function findGift(event) {
  getPointerCoordinates(event);

  const hits = raycaster.intersectObjects(presents, true);

  if (!hits.length) return null;

  let object = hits[0].object;

  while (object && !object.userData.isGift) {
    object = object.parent;
  }

  return object || null;
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;

  pointerDownPosition = {
    x: event.clientX,
    y: event.clientY
  };

  pointerMoved = false;
});

renderer.domElement.addEventListener('pointermove', (event) => {
  // Detect camera dragging
  if (pointerDownPosition) {
    const dx = event.clientX - pointerDownPosition.x;
    const dy = event.clientY - pointerDownPosition.y;

    if (Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      pointerMoved = true;
    }
  }

  // Touchscreens do not need hover effects
  if (event.pointerType === 'touch') return;

  const nextOrnament = findOrnament(event);
  const nextGift = findGift(event);

  if (hoveredOrnament !== nextOrnament) {
    if (hoveredOrnament) {
      hoveredOrnament.scale.setScalar(
        hoveredOrnament.userData.selected ? 1.2 : 1
      );
    }

    hoveredOrnament = nextOrnament;

    if (hoveredOrnament) {
      hoveredOrnament.scale.setScalar(1.3);
    }
  }

  if (hoveredGift !== nextGift) {
    if (hoveredGift) {
      gsap.killTweensOf(hoveredGift.scale);
      hoveredGift.scale.setScalar(1);
    }

    hoveredGift = nextGift;

    if (hoveredGift && !hoveredGift.userData.opened) {
      gsap.to(hoveredGift.scale, {
        x: 1.08,
        y: 1.08,
        z: 1.08,
        duration: 0.25,
        ease: 'power2.out'
      });
    }
  }

  renderer.domElement.style.cursor =
    hoveredOrnament || hoveredGift ? 'pointer' : 'grab';
});

renderer.domElement.addEventListener('pointerleave', () => {
  if (hoveredOrnament) {
    hoveredOrnament.scale.setScalar(
      hoveredOrnament.userData.selected ? 1.2 : 1
    );
  }

  if (hoveredGift) {
    gsap.to(hoveredGift.scale, {
      x: 1,
      y: 1,
      z: 1,
      duration: 0.2
    });
  }

  hoveredOrnament = null;
  hoveredGift = null;

  renderer.domElement.style.cursor = 'grab';
});


function openGift(gift) {
  if (gift.userData.opened) return;

  gift.userData.opened = true;

  const giftPosition = new THREE.Vector3();
  gift.getWorldPosition(giftPosition);

  // Golden magical burst at the gift
  burstParticles(giftPosition, 'gift');

  // White snow burst
  burstParticles(
    new THREE.Vector3(
      giftPosition.x,
      giftPosition.y + 0.5,
      giftPosition.z
    ),
    'snow'
  );

  const lidPivot = gift.userData.lidPivot;
  const message = giftMessages[gift.userData.index];

  // Open the lid
  gsap.to(lidPivot.rotation, {
    x: -Math.PI * 0.65,
    duration: 1.2,
    ease: 'back.out(1.5)'
  });

  // Small lift effect
  gsap.to(gift.position, {
    y: 0.25,
    duration: 0.4,
    yoyo: true,
    repeat: 1,
    ease: 'power2.out'
  });

  showSurprise(message.title, message.message);

  if (soundEnabled) {
    playBell(1046.5, 0.8);
  }
}

renderer.domElement.addEventListener('click', (event) => {
  // Ignore clicks that were actually camera drags
  if (pointerMoved) {
    pointerDownPosition = null;
    pointerMoved = false;
    return;
  }

  pointerDownPosition = null;
  pointerMoved = false;

  getPointerCoordinates(event);

  // Check whether the user clicked an ornament
  const ornamentHits = raycaster.intersectObjects(ornaments);

  if (ornamentHits.length) {
    const ornament = ornamentHits[0].object;

    ornament.userData.selected = !ornament.userData.selected;

    ornament.material.emissiveIntensity =
      ornament.userData.selected ? 1.5 : 0;

    ornament.scale.setScalar(
      ornament.userData.selected ? 1.2 : 1
    );

    if (soundEnabled) playBell(880, 0.3);

    return;
  }

  // Check whether the user clicked a gift
  const giftHits = raycaster.intersectObjects(presents, true);

  if (giftHits.length) {
    let gift = giftHits[0].object;

    while (gift && !gift.userData.isGift) {
      gift = gift.parent;
    }

    if (gift) {
      openGift(gift);
      return;
    }
  }

  // Check whether the user clicked the tree star

  const starHits = raycaster.intersectObject(star, true);

  if (starHits.length) {
    const starPosition = new THREE.Vector3();
    star.getWorldPosition(starPosition);

    // Golden sparkle burst around the star
    burstParticles(
      new THREE.Vector3(
        starPosition.x,
        starPosition.y,
        starPosition.z + 0.3
      ),
      'star'
    );

    showSurprise(
      'A Little Christmas Magic',
      'May your days be warm, your nights be bright, and your heart be full of wonder.'
    );

    if (soundEnabled) {
      playBell(1046.5, 0.8);
    }
  }

});

// --------------------------------------------------
// 6. SURPRISE MESSAGE
// --------------------------------------------------

function showSurprise(title, message) {
  document.getElementById('surprise-title').textContent = title;
  document.getElementById('surprise-text').textContent = message;

  surpriseMessage.classList.add('visible');
}

closeSurprise.addEventListener('click', () => {
  surpriseMessage.classList.remove('visible');
});

// --------------------------------------------------
// 7. EXPLORE BUTTON
// --------------------------------------------------

// --------------------------------------------------
// 7. EXPLORE BUTTON
// --------------------------------------------------

const exploreButton = document.getElementById('explore');

if (exploreButton) {
  exploreButton.addEventListener('click', () => {
    gsap.to(camera.position, {
      x: 8,
      y: 6,
      z: 11,
      duration: 2,
      ease: 'power3.inOut'
    });

    gsap.to(controls.target, {
      x: 0,
      y: 4,
      z: 0,
      duration: 2,
      ease: 'power3.inOut'
    });
  });
}

// --------------------------------------------------
// 8. MAIN ANIMATION LOOP
// --------------------------------------------------

const timer = new THREE.Timer();

function animate() {
  requestAnimationFrame(animate);

  timer.update();

  const delta = Math.min(timer.getDelta(), 0.05);
  const elapsed = timer.getElapsed();

  updateEnvironment(elapsed);
  updateSnow(delta, elapsed);
  updateParticles(delta);
  updateAmbientParticles(delta, elapsed);

  // Gentle tree movement
  tree.rotation.y = Math.sin(elapsed * 0.2) * 0.08;

  // Pulsating star
  const glow = 1 + Math.sin(elapsed * 2) * 0.08;

  star.scale.setScalar(glow);
  starLight.intensity = 30 + Math.sin(elapsed * 2) * 8;

  // Twinkling fairy lights
  fairyLights.children.forEach((child) => {
    // Animate only actual bulbs, not glow sprites or point lights.
    if (!child.isMesh || !child.material) return;

    const phase = child.userData.phase ?? 0;

    child.material.opacity =
      0.7 + Math.sin(elapsed * 3 + phase) * 0.25;
  });

  // Gentle camera drift after the intro
  if (experienceStarted) {
    camera.position.x += Math.sin(elapsed * 0.15) * delta * 0.025;
    camera.position.y += Math.sin(elapsed * 0.2) * delta * 0.01;
  }

  controls.update();
  renderer.render(scene, camera);
}

animate();

// --------------------------------------------------
// 9. RESPONSIVE RENDERING
// --------------------------------------------------

window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
});


// Guestbook controls
const guestbookToggle = document.getElementById('guestbook-toggle');
const guestbookOverlay = document.getElementById('guestbook-overlay');
const guestbookClose = document.getElementById('guestbook-close');

guestbookToggle?.addEventListener('click', () => {
  guestbookOverlay.classList.add('visible');
  guestbookOverlay.setAttribute('aria-hidden', 'false');
  guestbookToggle.setAttribute('aria-expanded', 'true');
});

guestbookClose?.addEventListener('click', () => {
  guestbookOverlay.classList.remove('visible');
  guestbookOverlay.setAttribute('aria-hidden', 'true');
  guestbookToggle.setAttribute('aria-expanded', 'false');
});

guestbookOverlay?.addEventListener('click', (event) => {
  if (event.target === guestbookOverlay) {
    guestbookClose.click();
  }
});



/* =================================
   GUESTBOOK: RANDOM NAMES & MESSAGES
================================= */


/* =================================
   GUESTBOOK: SUPABASE INTEGRATION
================================= */

(() => {
  const form = document.getElementById('guestbook-form');
  const nameInput = document.getElementById('guest-name');
  const messageInput = document.getElementById('guest-message');
  const randomNameButton = document.getElementById('random-name');
  const messagesContainer = document.getElementById('guestbook-messages');
  const status = document.getElementById('guestbook-status');

  if (
    !form ||
    !nameInput ||
    !messageInput ||
    !randomNameButton ||
    !messagesContainer ||
    !status
  ) {
    logAppError('Guestbook elements could not be found.');
    return;
  }

  const firstNames = [
    'Snowflake', 'Holly', 'Noel', 'Cocoa', 'Mistletoe',
    'Winter', 'Jingle', 'Frosty', 'Merry', 'Star',
    'Gingerbread', 'Evergreen', 'Nicholas', 'Joy'
  ];

  const lastNames = [
    'Sparkle', 'Wishes', 'Bells', 'Snowfall', 'Wonder',
    'Lights', 'Pine', 'Twinkle', 'Dreamer', 'Frost',
    'Cookie', 'Starlight', 'Cheer', 'Reindeer'
  ];

  function generateRandomName() {
    const first = firstNames[
      Math.floor(Math.random() * firstNames.length)
    ];

    const last = lastNames[
      Math.floor(Math.random() * lastNames.length)
    ];

    return `${first} ${last}`;
  }

  function renderMessages(messages) {
    messagesContainer.replaceChildren();

    if (messages.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'guestbook-empty';
      empty.textContent = 'No messages yet. Be the first to leave one.';
      messagesContainer.appendChild(empty);
      return;
    }

    messages.forEach((message) => {
      const card = document.createElement('article');
      card.className = 'guestbook-message';

      const author = document.createElement('h4');
      author.textContent = message.name;

      const content = document.createElement('p');
      content.textContent = message.message;

      const date = document.createElement('span');
      date.className = 'guestbook-message-date';
      date.textContent = new Date(message.created_at).toLocaleDateString(
        undefined,
        { day: 'numeric', month: 'short', year: 'numeric' }
      );

      card.append(author, content, date);
      messagesContainer.appendChild(card);
    });
  }

  let latestLoadRequest = 0;
  let initialLoad = true;

  async function loadMessages() {
    const requestId = ++latestLoadRequest;

    if (initialLoad) {
      messagesContainer.textContent = 'Loading messages...';
    }

    const { data, error } = await supabase
      .from('guestbook_messages')
      .select('name, message, created_at')
      .eq('approved', true)
      .order('created_at', { ascending: false });

    // Ignore outdated requests
    if (requestId !== latestLoadRequest) return;

    if (error) {
      logAppError('Guestbook loading error:', error);

      if (initialLoad) {
        messagesContainer.textContent =
          'Could not load messages. Please try again later.';
      }

      return;
    }

    renderMessages(data || []);
    initialLoad = false;
  }

  randomNameButton.addEventListener('click', () => {
    nameInput.value = generateRandomName();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const name = nameInput.value.trim() || generateRandomName();
    const messageText = messageInput.value.trim();

    if (!messageText) {
      status.textContent = 'Please write a message first.';
      return;
    }

    if (messageText.length < 5 || messageText.length > 150) {
      status.textContent = 'Your message must be between 5 and 150 characters.';
      return;
    }

    const submitButton = form.querySelector('[type="submit"]');

    if (submitButton) {
      submitButton.disabled = true;
    }

    status.textContent = 'Sending your Christmas message...';

    const { error } = await supabase
      .from('guestbook_messages')
      .insert({
        name: name.slice(0, 40),
        message: messageText,
        approved: false
      });

    if (submitButton) {
      submitButton.disabled = false;
    }

    if (error) {
      logAppError('Guestbook submission error:', error);
      status.textContent = 'Could not submit your message. Please try again.';
      return;
    }

    nameInput.value = name;
    messageInput.value = '';
    messageCount.textContent = '0 / 150 characters';
    status.textContent = 'Your message has been submitted for approval!';

    await loadMessages();
  });

  // Initial message load
  loadMessages();

  // Fallback refresh in case a Realtime event is missed
  const guestbookRefreshInterval = setInterval(() => {
    if (!document.hidden) {
      loadMessages();
    }
  }, 10000);

  // Listen for database changes in real time
  const guestbookChannel = supabase
    .channel('guestbook-live')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'guestbook_messages'
      },
      () => {
        loadMessages();
      }
    )
    .subscribe((_status, error) => {
      if (error) {
        logAppError('Guestbook Realtime error:', error);
      }

    });

  // Clean up subscription when leaving the page
  window.addEventListener('beforeunload', () => {
    supabase.removeChannel(guestbookChannel);
  });
})();