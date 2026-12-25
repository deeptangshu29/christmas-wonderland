import * as THREE from 'three';

export function createParticleEffects(scene) {
	const effects = [];

	const configurations = {
		gift: {
			count: 140,
			color: 0xffb000,
			size: 0.16,
			speed: 5,
			gravity: 1.5,
			lifetime: 1.8
		},

		star: {
			count: 110,
			color: 0xffd000,
			size: 0.13,
			speed: 3.5,
			gravity: 0.2,
			lifetime: 1.6
		},

		snow: {
			count: 55,
			color: 0xffffff,
			size: 0.09,
			speed: 2.8,
			gravity: -0.3,
			lifetime: 1.6
		}
	};

	function burst(position, type = 'gift') {
		const config = configurations[type];

		if (!config) return;

		const positions = new Float32Array(config.count * 3);
		const velocities = new Float32Array(config.count * 3);

		for (let i = 0; i < config.count; i++) {
			const index = i * 3;

			positions[index] = position.x;
			positions[index + 1] = position.y;
			positions[index + 2] = position.z;

			let x = Math.random() * 2 - 1;
			let y = Math.random() * 2 - 1;
			let z = Math.random() * 2 - 1;

			const length = Math.sqrt(x * x + y * y + z * z) || 1;
			const speed = config.speed * (0.5 + Math.random());

			velocities[index] = (x / length) * speed;
			velocities[index + 1] = (y / length) * speed;
			velocities[index + 2] = (z / length) * speed;
		}

		const geometry = new THREE.BufferGeometry();

		geometry.setAttribute(
			'position',
			new THREE.BufferAttribute(positions, 3)
		);

		const material = new THREE.PointsMaterial({
			color: config.color,
			size: config.size,
			transparent: true,
			opacity: 1,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			sizeAttenuation: true
		});

		const particles = new THREE.Points(geometry, material);
		scene.add(particles);

		effects.push({
			particles,
			geometry,
			material,
			velocities,
			age: 0,
			lifetime: config.lifetime,
			gravity: config.gravity,
			count: config.count
		});
	}

	function update(delta) {
		for (let i = effects.length - 1; i >= 0; i--) {
			const effect = effects[i];

			effect.age += delta;

			const progress = effect.age / effect.lifetime;

			if (progress >= 1) {
				scene.remove(effect.particles);
				effect.geometry.dispose();
				effect.material.dispose();

				effects.splice(i, 1);
				continue;
			}

			const positions =
				effect.geometry.attributes.position.array;

			const velocities = effect.velocities;

			for (let j = 0; j < effect.count; j++) {
				const index = j * 3;

				positions[index] += velocities[index] * delta;
				positions[index + 1] += velocities[index + 1] * delta;
				positions[index + 2] += velocities[index + 2] * delta;

				velocities[index + 1] -= effect.gravity * delta;
			}

			effect.geometry.attributes.position.needsUpdate = true;
			effect.material.opacity = 1 - progress;
		}
	}

	function dispose() {
		for (const effect of effects) {
			scene.remove(effect.particles);
			effect.geometry.dispose();
			effect.material.dispose();
		}

		effects.length = 0;
	}

	return { burst, update, dispose };
}