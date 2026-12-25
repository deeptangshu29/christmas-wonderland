
import * as THREE from 'three';

export function createFairyLights(tree) {
	const bulbs = new THREE.Group();

	// Shared bulb geometry and material.
	const bulbGeometry = new THREE.SphereGeometry(0.085, 16, 16);

	const bulbMaterial = new THREE.MeshStandardMaterial({
		color: 0xffe2a0,
		emissive: 0xffa52f,
		emissiveIntensity: 4.0,
		roughness: 0.2,
		metalness: 0.05
	});

	// Create a soft radial glow texture.
	const canvas = document.createElement('canvas');
	canvas.width = 128;
	canvas.height = 128;

	const ctx = canvas.getContext('2d');

	const gradient = ctx.createRadialGradient(
		64, 64, 2,
		64, 64, 64
	);

	gradient.addColorStop(0, 'rgba(255, 220, 140, 0.8)');
	gradient.addColorStop(0.2, 'rgba(255, 180, 75, 0.4)');
	gradient.addColorStop(0.55, 'rgba(255, 150, 45, 0.12)');
	gradient.addColorStop(1, 'rgba(255, 150, 45, 0)');

	ctx.fillStyle = gradient;
	ctx.fillRect(0, 0, 128, 128);

	const glowTexture = new THREE.CanvasTexture(canvas);

	const glowMaterial = new THREE.SpriteMaterial({
		map: glowTexture,
		color: 0xffd58a,
		transparent: true,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
		fog: false,
		opacity: 0.8
	});

	const bulbCount = 180;

	for (let i = 0; i < bulbCount; i++) {
		const progress = i / bulbCount;

		const angle = progress * Math.PI * 14;
		const height = 0.8 + progress * 7.1;

		const radius = 2.7 * (1 - height / 9.2) + 0.2;

		const position = new THREE.Vector3(
			Math.cos(angle) * radius,
			height,
			Math.sin(angle) * radius
		);

		// Actual glowing bulb.
		const bulb = new THREE.Mesh(
			bulbGeometry,
			bulbMaterial
		);

		bulb.position.copy(position);
		bulb.userData.phase = Math.random() * Math.PI * 2;

		bulbs.add(bulb);

		// Soft glow surrounding the bulb.
		const glow = new THREE.Sprite(glowMaterial);

		glow.position.copy(position);
		glow.scale.set(0.48, 0.48, 1);

		bulbs.add(glow);
	}

	// A limited number of warm lights illuminate nearby branches.
	const lightCount = 8;

	for (let i = 0; i < lightCount; i++) {
		const progress = (i + 0.5) / lightCount;

		const angle = progress * Math.PI * 14;
		const height = 1.2 + progress * 6.2;

		const radius = 2.7 * (1 - height / 9.2) + 0.35;

		const light = new THREE.PointLight(
			0xffb85c,
			2.0,
			4.0,
			2
		);

		light.position.set(
			Math.cos(angle) * radius,
			height,
			Math.sin(angle) * radius
		);

		light.castShadow = false;

		bulbs.add(light);
	}

	tree.add(bulbs);

	return bulbs;
}
