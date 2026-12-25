
import * as THREE from 'three';

export function createOrnaments(tree) {
	const colors = [
		0xc62828,
		0xe6bd65,
		0xe8edf5,
		0x8b1538
	];

	const ornaments = [];

	const geometry = new THREE.SphereGeometry(0.13, 24, 24);

	for (let i = 0; i < 85; i++) {
		const height = 1.2 + Math.random() * 6.3;
		const angle = Math.random() * Math.PI * 2;

		const radius = 2.7 * (1 - height / 9.2) + 0.15;

		const color = colors[
			Math.floor(Math.random() * colors.length)
		];

		const material = new THREE.MeshStandardMaterial({
			color,
			metalness: 0.75,
			roughness: 0.2,
			emissive: color,
			emissiveIntensity: 0
		});

		const ornament = new THREE.Mesh(geometry, material);

		ornament.position.set(
			Math.cos(angle) * radius,
			height,
			Math.sin(angle) * radius
		);

		ornament.castShadow = true;

		ornament.userData.isOrnament = true;
		ornament.userData.selected = false;

		tree.add(ornament);
		ornaments.push(ornament);
	}

	return ornaments;
}
