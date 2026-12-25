import WebGL from 'three/addons/capabilities/WebGL.js';
import * as THREE from 'three';
import { OrbitControls } from
	'three/addons/controls/OrbitControls.js';

export function createScene() {
	if (!WebGL.isWebGL2Available()) {
		const warning = WebGL.getWebGL2ErrorMessage();

		warning.style.position = 'fixed';
		warning.style.inset = '0';
		warning.style.display = 'grid';
		warning.style.placeItems = 'center';
		warning.style.padding = '24px';
		warning.style.background = '#050b18';
		warning.style.color = '#ffffff';
		warning.style.zIndex = '99999';

		document.body.appendChild(warning);

		throw new Error('WebGL 2 is not supported by this browser.');
	}
	
	const scene = new THREE.Scene();

	scene.background = new THREE.Color('#050b18');
	scene.fog = new THREE.FogExp2('#050b18', 0.022);

	const camera = new THREE.PerspectiveCamera(
		50,
		window.innerWidth / window.innerHeight,
		0.1,
		100
	);

	camera.position.set(10, 7, 15);

	const renderer = new THREE.WebGLRenderer({
		antialias: true,
		powerPreference: 'high-performance'
	});

	const isMobile = window.matchMedia(
		'(pointer: coarse)'
	).matches;

	const deviceMemory = navigator.deviceMemory || 4;

	const maxPixelRatio = isMobile
		? (deviceMemory <= 4 ? 1.25 : 1.5)
		: 2;

	renderer.setPixelRatio(
		Math.min(window.devicePixelRatio, maxPixelRatio)
	);

	renderer.setSize(window.innerWidth, window.innerHeight);

	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;

	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.35;

	document.body.appendChild(renderer.domElement);

	const controls = new OrbitControls(camera, renderer.domElement);

	// Smooth camera movement
	controls.enableDamping = true;
	controls.dampingFactor = 0.06;

	// Zoom limits
	controls.enableZoom = true;
	controls.minDistance = 7;
	controls.maxDistance = 22;

	// Rotation limits
	controls.enableRotate = true;
	controls.minPolarAngle = 0.25;
	controls.maxPolarAngle = Math.PI / 2.05;

	// Disable panning to keep the tree centered
	controls.enablePan = false;

	// Touch configuration
	controls.touches.ONE = THREE.TOUCH.ROTATE;
	controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;

	// Mouse configuration
	controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
	controls.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
	controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;

	// Camera target
	controls.target.set(0, 4, 0);

	if (window.matchMedia('(pointer: coarse)').matches) {
		controls.rotateSpeed = 0.7;
		controls.zoomSpeed = 0.8;
	} else {
		controls.rotateSpeed = 1;
		controls.zoomSpeed = 1;
	}

	return { scene, camera, renderer, controls };
}
