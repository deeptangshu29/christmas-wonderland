import * as THREE from 'three';

export function createAmbientParticles(scene) {
	const count = 100;

	const positions = new Float32Array(count * 3);
	const speeds = new Float32Array(count);
	const driftX = new Float32Array(count);
	const driftZ = new Float32Array(count);

	for (let i = 0; i < count; i++) {
		const angle = Math.random() * Math.PI * 2;
		const radius = 2.5 + Math.random() * 2.5;

		positions[i * 3] = Math.cos(angle) * radius;
		positions[i * 3 + 1] = 0.5 + Math.random() * 8;
		positions[i * 3 + 2] = Math.sin(angle) * radius;

		speeds[i] = 0.3 + Math.random() * 0.5;
		driftX[i] = (Math.random() - 0.5) * 0.12;
		driftZ[i] = (Math.random() - 0.5) * 0.12;
	}

	const geometry = new THREE.BufferGeometry();

	geometry.setAttribute(
		'position',
		new THREE.BufferAttribute(positions, 3)
	);

	const material = new THREE.PointsMaterial({
		color: 0xffd477,
		size: 0.065,
		transparent: true,
		opacity: 0.65,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
		sizeAttenuation: true
	});

	const particles = new THREE.Points(geometry, material);
	scene.add(particles);

	function update(delta, elapsed) {
		const points = geometry.attributes.position.array;

		// Shared atmospheric movement
		const windX = Math.sin(elapsed * 0.7) * 0.04;
		const windZ = Math.cos(elapsed * 0.6) * 0.04;

		for (let i = 0; i < count; i++) {
			const index = i * 3;

			points[index + 1] += speeds[i] * delta;
			points[index] += (windX + driftX[i]) * delta;
			points[index + 2] += (windZ + driftZ[i]) * delta;

			if (points[index + 1] > 9) {
				points[index + 1] = 0.5;
			}
		}

		geometry.attributes.position.needsUpdate = true;

		material.opacity =
			0.45 + Math.sin(elapsed * 1.5) * 0.15;
	}

	function dispose() {
		scene.remove(particles);
		geometry.dispose();
		material.dispose();
	}

	return { update, dispose };
}