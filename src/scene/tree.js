
import * as THREE from 'three';

export function createTree(scene) {
	const tree = new THREE.Group();

	const branchMaterials = [
		new THREE.MeshStandardMaterial({ color: 0x0b3825, roughness: 1 }),
		new THREE.MeshStandardMaterial({ color: 0x10452d, roughness: 1 }),
		new THREE.MeshStandardMaterial({ color: 0x165637, roughness: 1 })
	];

	const needleMaterials = [
		new THREE.MeshStandardMaterial({ color: 0x103c28, roughness: 0.95 }),
		new THREE.MeshStandardMaterial({ color: 0x175331, roughness: 0.95 }),
		new THREE.MeshStandardMaterial({ color: 0x21663a, roughness: 0.95 })
	];

	// Trunk
	const trunk = new THREE.Mesh(
		new THREE.CylinderGeometry(0.25, 0.43, 1.8, 20),
		new THREE.MeshStandardMaterial({
			color: 0x65432e,
			roughness: 1
		})
	);

	trunk.position.y = 0.9;
	trunk.castShadow = true;
	tree.add(trunk);

	// Instanced pine needles for efficient rendering.
	const needleGeometry = new THREE.ConeGeometry(0.055, 0.58, 5);

	const needleInstances = needleMaterials.map((material) => {
		const mesh = new THREE.InstancedMesh(
			needleGeometry,
			material,
			20000
		);

		mesh.castShadow = true;
		mesh.receiveShadow = true;
		tree.add(mesh);

		return { mesh, count: 0 };
	});

	const dummy = new THREE.Object3D();
	const up = new THREE.Vector3(0, 1, 0);

	function addNeedle(position, direction) {
		const materialIndex = Math.floor(
			Math.random() * needleInstances.length
		);

		const entry = needleInstances[materialIndex];

		if (entry.count >= 20000) return;

		dummy.position.copy(position);

		dummy.quaternion.setFromUnitVectors(
			up,
			direction.clone().normalize()
		);

		const scale = 0.7 + Math.random() * 0.65;

		dummy.scale.set(scale, scale, scale);
		dummy.updateMatrix();

		entry.mesh.setMatrixAt(entry.count, dummy.matrix);
		entry.count++;
	}

	const tierCount = 11;
	const branchesPerTier = 18;

	// Main foliage structure.
	for (let tier = 0; tier < tierCount; tier++) {
		const progress = tier / (tierCount - 1);

		const height = 0.95 + tier * 0.57;

		const branchLength =
			2.75 * Math.pow(1 - progress, 0.55) + 0.25;

		for (let branch = 0; branch < branchesPerTier; branch++) {
			const angle =
				(branch / branchesPerTier) * Math.PI * 2 +
				tier * 0.23 +
				(Math.random() - 0.5) * 0.12;

			const radial = new THREE.Vector3(
				Math.cos(angle),
				0,
				Math.sin(angle)
			);

			const length =
				branchLength * (0.88 + Math.random() * 0.2);

			const drop = length * (0.22 + Math.random() * 0.12);

			const start = new THREE.Vector3(
				radial.x * 0.1,
				height,
				radial.z * 0.1
			);

			const middle = new THREE.Vector3(
				radial.x * length * 0.58,
				height - drop * 0.35,
				radial.z * length * 0.58
			);

			const end = new THREE.Vector3(
				radial.x * length,
				height - drop,
				radial.z * length
			);

			const curve = new THREE.CatmullRomCurve3([
				start,
				middle,
				end
			]);

			const branchGeometry = new THREE.TubeGeometry(
				curve,
				12,
				0.055 * (1 - progress * 0.55),
				5,
				false
			);

			const branchMesh = new THREE.Mesh(
				branchGeometry,
				branchMaterials[tier % branchMaterials.length]
			);

			branchMesh.castShadow = true;
			tree.add(branchMesh);

			// Dense needles and secondary shoots.
			const samples = 10;

			for (let sample = 1; sample <= samples; sample++) {
				const t = sample / (samples + 1);
				const point = curve.getPoint(t);

				const tangent = curve.getTangent(t).normalize();

				for (let needle = 0; needle < 10; needle++) {
					const spread =
						(needle / 10) * Math.PI * 2 +
						Math.random() * 0.4;

					const side = new THREE.Vector3(
						Math.cos(spread),
						0,
						Math.sin(spread)
					);

					const direction = radial.clone()
						.multiplyScalar(0.65)
						.add(side.multiplyScalar(0.75))
						.add(new THREE.Vector3(
							0,
							0.35 + Math.random() * 0.25,
							0
						))
						.add(tangent.clone().multiplyScalar(0.2));

					const position = point.clone().add(
						direction.clone().normalize().multiplyScalar(0.12)
					);

					addNeedle(position, direction);

					// Additional smaller shoots fill the canopy.
					if (needle % 2 === 0) {
						const shootDirection = radial.clone()
							.multiplyScalar(0.85)
							.add(side.clone().multiplyScalar(0.4))
							.add(new THREE.Vector3(0, 0.5, 0));

						const shootPosition = point.clone().add(
							shootDirection.clone().normalize().multiplyScalar(
								0.16 + Math.random() * 0.12
							)
						);

						addNeedle(shootPosition, shootDirection);
					}
				}
			}
		}
	}

	// Update GPU instance buffers.
	for (const entry of needleInstances) {
		entry.mesh.count = entry.count;
		entry.mesh.instanceMatrix.needsUpdate = true;
	}

	// Central leader.
	const leader = new THREE.Mesh(
		new THREE.CylinderGeometry(0.035, 0.09, 1.1, 8),
		branchMaterials[1]
	);

	leader.position.y = 7.45;
	tree.add(leader);

	// Five-point golden star.
	const starShape = new THREE.Shape();

	const outerRadius = 0.48;
	const innerRadius = 0.21;

	for (let i = 0; i < 10; i++) {
		const angle = -Math.PI / 2 + i * Math.PI / 5;
		const radius = i % 2 === 0 ? outerRadius : innerRadius;

		const x = Math.cos(angle) * radius;
		const y = Math.sin(angle) * radius;

		if (i === 0) {
			starShape.moveTo(x, y);
		} else {
			starShape.lineTo(x, y);
		}
	}

	starShape.closePath();

	const starGeometry = new THREE.ExtrudeGeometry(starShape, {
		depth: 0.12,
		bevelEnabled: true,
		bevelSegments: 3,
		steps: 1,
		bevelSize: 0.035,
		bevelThickness: 0.035
	});

	starGeometry.center();

	const starMaterial = new THREE.MeshStandardMaterial({
		color: 0xffd477,
		emissive: 0xffa500,
		emissiveIntensity: 3.2,
		metalness: 0.45,
		roughness: 0.25
	});

	const star = new THREE.Mesh(starGeometry, starMaterial);

	star.position.set(0, 8.2, 0);
	star.castShadow = true;

	tree.add(star);

	scene.add(tree);

	return { tree, star };
}
