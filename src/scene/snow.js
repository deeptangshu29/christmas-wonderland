
import * as THREE from 'three';

function createSnowflakeTexture() {
	const size = 128;
	const canvas = document.createElement('canvas');

	canvas.width = size;
	canvas.height = size;

	const ctx = canvas.getContext('2d');
	const center = size / 2;
	const radius = 48;

	ctx.clearRect(0, 0, size, size);

	ctx.strokeStyle = '#ffffff';
	ctx.lineWidth = 4;
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';

	// Six main snowflake arms
	for (let i = 0; i < 6; i++) {
		const angle = (Math.PI * 2 * i) / 6;

		const endX = center + Math.cos(angle) * radius;
		const endY = center + Math.sin(angle) * radius;

		ctx.beginPath();
		ctx.moveTo(center, center);
		ctx.lineTo(endX, endY);
		ctx.stroke();

		// Small branches on each arm
		const branchLength = 15;
		const branchPosition = 0.65;

		const branchX =
			center + Math.cos(angle) * radius * branchPosition;

		const branchY =
			center + Math.sin(angle) * radius * branchPosition;

		for (const direction of [-1, 1]) {
			const branchAngle = angle + direction * 0.75;

			ctx.beginPath();
			ctx.moveTo(branchX, branchY);
			ctx.lineTo(
				branchX + Math.cos(branchAngle) * branchLength,
				branchY + Math.sin(branchAngle) * branchLength
			);
			ctx.stroke();
		}
	}

	// Bright central crystal
	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	ctx.arc(center, center, 5, 0, Math.PI * 2);
	ctx.fill();

	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;

	return texture;
}

export function createSnow(scene) {
	const count = 1400;

	const positions = new Float32Array(count * 3);
	const speeds = new Float32Array(count);
	const drift = new Float32Array(count);

	for (let i = 0; i < count; i++) {
		const index = i * 3;

		positions[index] = (Math.random() - 0.5) * 35;
		positions[index + 1] = Math.random() * 20;
		positions[index + 2] = (Math.random() - 0.5) * 35;

		speeds[i] = 0.5 + Math.random() * 1.5;
		drift[i] = (Math.random() - 0.5) * 0.15;
	}

	const geometry = new THREE.BufferGeometry();

	geometry.setAttribute(
		'position',
		new THREE.BufferAttribute(positions, 3)
	);

	const snowflakeTexture = createSnowflakeTexture();

	const material = new THREE.PointsMaterial({
		color: 0xffffff,
		map: snowflakeTexture,
		size: 0.28,
		transparent: true,
		opacity: 0.95,
		alphaTest: 0.08,
		sizeAttenuation: true,
		depthWrite: false
	});

	const snow = new THREE.Points(geometry, material);
	snow.frustumCulled = false;

	scene.add(snow);

	function update(delta, elapsed) {
		const points = geometry.attributes.position.array;

		const wind = Math.sin(elapsed * 0.5) * 0.04;

		for (let i = 0; i < count; i++) {
			const index = i * 3;

			points[index + 1] -= speeds[i] * delta;
			points[index] += (wind + drift[i]) * delta;

			// Gentle sideways movement
			points[index + 2] +=
				Math.sin(elapsed * 0.4 + i) * 0.015 * delta;

			if (points[index + 1] < 0) {
				points[index] = (Math.random() - 0.5) * 35;
				points[index + 1] = 20 + Math.random() * 5;
				points[index + 2] = (Math.random() - 0.5) * 35;
			}
		}

		geometry.attributes.position.needsUpdate = true;
	}

	function dispose() {
		scene.remove(snow);
		geometry.dispose();
		material.dispose();
		snowflakeTexture.dispose();
	}

	return { snow, update, dispose };
}
