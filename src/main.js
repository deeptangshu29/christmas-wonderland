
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

// --------------------------------------------------
// 1. INITIALIZE SCENE
// --------------------------------------------------

const { scene, camera, renderer, controls } = createScene();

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

const soundButton = document.getElementById('sound-toggle');

const surpriseMessage = document.getElementById('surprise-message');
const closeSurprise = document.getElementById('close-surprise');

let experienceStarted = false;

// Prepare shaders before showing the intro
async function prepareExperience() {
  try {
    await renderer.compileAsync(scene, camera);
  } catch (error) {
    console.warn('Shader preparation encountered an issue:', error);
  } finally {
    loadingScreen.classList.add('hidden');
  }
}

prepareExperience();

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

let audioContext = null;
let soundEnabled = false;
let soundTimer = null;

function playBell(frequency, duration = 0.5) {
  if (!audioContext || !soundEnabled) return;

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;

  gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.12,
    audioContext.currentTime + 0.03
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    audioContext.currentTime + duration
  );

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

// A gentle repeating Christmas-inspired melody
const melody = [
  659.25, 783.99, 880, 783.99,
  659.25, 587.33, 523.25, 587.33
];

let melodyIndex = 0;

function startSound() {
  if (!audioContext) {
    audioContext = new window.AudioContext();
  }

  audioContext.resume();

  soundEnabled = true;
  soundButton.textContent = 'SOUND: ON';

  soundTimer = window.setInterval(() => {
    playBell(melody[melodyIndex]);
    melodyIndex = (melodyIndex + 1) % melody.length;
  }, 650);
}

function stopSound() {
  soundEnabled = false;
  soundButton.textContent = 'SOUND: OFF';

  if (soundTimer) {
    clearInterval(soundTimer);
    soundTimer = null;
  }
}

soundButton.addEventListener('click', () => {
  if (soundEnabled) {
    stopSound();
  } else {
    startSound();
  }
});

// --------------------------------------------------
// 4. ENTER THE EXPERIENCE
// --------------------------------------------------

beginButton.addEventListener('click', () => {
  if (experienceStarted) return;

  experienceStarted = true;

  // Start sound after explicit user interaction
  startSound();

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
    console.error('Guestbook elements could not be found.');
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

  async function loadMessages() {
    messagesContainer.textContent = 'Loading messages...';

    const { data, error } = await supabase
      .from('guestbook_messages')
      .select('name, message, created_at')
      .eq('approved', true)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Guestbook loading error:', error);
      messagesContainer.textContent = 'Could not load messages. Please try again later.';
      return;
    }

    renderMessages(data || []);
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

    if (messageText.length > 500) {
      status.textContent = 'Your message is too long.';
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
      console.error('Guestbook submission error:', error);
      status.textContent = 'Could not submit your message. Please try again.';
      return;
    }

    nameInput.value = name;
    messageInput.value = '';
    status.textContent = 'Your message has been submitted for approval!';

    await loadMessages();
  });

  loadMessages();
})();
