
import * as THREE from 'three';

function createStars(scene) {
	const count = 2200;
	const positions = new Float32Array(count * 3);
	const colors = new Float32Array(count * 3);

	const colorPalette = [
		new THREE.Color(0xffffff),
		new THREE.Color(0xc8dcff),
		new THREE.Color(0xffe8c2)
	];

	for (let i = 0; i < count; i++) {
		const index = i * 3;

		const angle = Math.random() * Math.PI * 2;
		const height = 0.08 + Math.random() * 0.92;
		const horizontal = Math.sqrt(1 - height * height);
		const radius = 85 + Math.random() * 5;

		positions[index] = Math.cos(angle) * horizontal * radius;
		positions[index + 1] = height * radius + 2;
		positions[index + 2] = Math.sin(angle) * horizontal * radius;

		const color =
			colorPalette[Math.floor(Math.random() * colorPalette.length)];

		const brightness = 0.65 + Math.random() * 0.35;

		colors[index] = color.r * brightness;
		colors[index + 1] = color.g * brightness;
		colors[index + 2] = color.b * brightness;
	}

	const geometry = new THREE.BufferGeometry();

	geometry.setAttribute(
		'position',
		new THREE.BufferAttribute(positions, 3)
	);

	geometry.setAttribute(
		'color',
		new THREE.BufferAttribute(colors, 3)
	);

	const material = new THREE.PointsMaterial({
		size: 2,
		sizeAttenuation: false,
		vertexColors: true,
		transparent: true,
		opacity: 0.95,
		depthWrite: false,
		fog: false
	});

	// Give individual stars independent twinkling animations.
	material.onBeforeCompile = (shader) => {
		shader.uniforms.uTime = { value: 0 };

		shader.vertexShader = shader.vertexShader.replace(
			'#include <common>',
			`#include <common>
			uniform float uTime;
			varying float vTwinkle;`
		);

		shader.vertexShader = shader.vertexShader.replace(
			'#include <begin_vertex>',
			`#include <begin_vertex>
			float phase = dot(position, vec3(12.9898, 78.233, 37.719));
			vTwinkle = 0.72 + 0.28 * sin(uTime * 1.8 + phase);`
		);

		shader.fragmentShader = shader.fragmentShader.replace(
			'#include <common>',
			`#include <common>
			varying float vTwinkle;`
		);

		shader.fragmentShader = shader.fragmentShader.replace(
			'#include <output_fragment>',
			`diffuseColor.rgb *= vTwinkle;
			#include <output_fragment>`
		);

		material.userData.shader = shader;
	};

	material.customProgramCacheKey = () => 'star-twinkle-v1';

	const stars = new THREE.Points(geometry, material);
	stars.frustumCulled = false;

	scene.add(stars);

	return {
		stars,
		update(elapsed) {
			if (material.userData.shader) {
				material.userData.shader.uniforms.uTime.value = elapsed;
			}
		}
	};
}


function createMoon(scene) {
	const moonGroup = new THREE.Group();

	// Create a detailed procedural lunar surface.
	const canvas = document.createElement('canvas');
	canvas.width = 1024;
	canvas.height = 512;

	const ctx = canvas.getContext('2d');

	ctx.fillStyle = '#c5c7ce';
	ctx.fillRect(0, 0, canvas.width, canvas.height);

	// Subtle lunar surface variation.
	for (let i = 0; i < 9000; i++) {
		const x = Math.random() * canvas.width;
		const y = Math.random() * canvas.height;
		const radius = Math.random() * 3 + 0.5;
		const shade = Math.floor(125 + Math.random() * 100);

		ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade + 5}, ${Math.random() * 0.16})`;
		ctx.beginPath();
		ctx.arc(x, y, radius, 0, Math.PI * 2);
		ctx.fill();
	}

	// Dark lunar maria (large volcanic plains).
	const maria = [
		[240, 145, 95, 52],
		[410, 210, 110, 65],
		[680, 130, 85, 48],
		[800, 320, 100, 60],
		[520, 390, 70, 40]
	];

	maria.forEach(([x, y, rx, ry]) => {
		const gradient = ctx.createRadialGradient(
			x, y, 5,
			x, y, Math.max(rx, ry)
		);

		gradient.addColorStop(0, 'rgba(75, 79, 91, 0.38)');
		gradient.addColorStop(0.65, 'rgba(95, 100, 113, 0.22)');
		gradient.addColorStop(1, 'rgba(110, 115, 125, 0)');

		ctx.fillStyle = gradient;
		ctx.beginPath();
		ctx.ellipse(x, y, rx, ry, Math.random(), 0, Math.PI * 2);
		ctx.fill();
	});

	// Individual impact craters.
	for (let i = 0; i < 260; i++) {
		const x = Math.random() * canvas.width;
		const y = Math.random() * canvas.height;
		const radius = 2 + Math.random() * 15;

		// Crater shadow.
		ctx.fillStyle = 'rgba(55, 61, 76, 0.22)';
		ctx.beginPath();
		ctx.arc(x + radius * 0.15, y + radius * 0.15, radius, 0, Math.PI * 2);
		ctx.fill();

		// Raised crater rim.
		const rim = ctx.createRadialGradient(
			x - radius * 0.25,
			y - radius * 0.25,
			radius * 0.2,
			x,
			y,
			radius
		);

		rim.addColorStop(0, 'rgba(80, 85, 100, 0.12)');
		rim.addColorStop(0.72, 'rgba(100, 105, 120, 0.08)');
		rim.addColorStop(0.9, 'rgba(235, 237, 245, 0.3)');
		rim.addColorStop(1, 'rgba(100, 105, 120, 0.08)');

		ctx.fillStyle = rim;
		ctx.beginPath();
		ctx.arc(x, y, radius, 0, Math.PI * 2);
		ctx.fill();
	}

	const moonTexture = new THREE.CanvasTexture(canvas);
	moonTexture.colorSpace = THREE.SRGBColorSpace;
	moonTexture.anisotropy = 8;

	const moonGeometry = new THREE.SphereGeometry(3.2, 96, 96);

	const moonMaterial = new THREE.MeshStandardMaterial({
		map: moonTexture,
		roughness: 1,
		metalness: 0,
		emissive: 0x252a38,
		emissiveIntensity: 0.12
	});

	const moon = new THREE.Mesh(moonGeometry, moonMaterial);
	moonGroup.add(moon);

	// Atmospheric lunar halo.
	const haloCanvas = document.createElement('canvas');
	haloCanvas.width = 256;
	haloCanvas.height = 256;

	const haloContext = haloCanvas.getContext('2d');

	const haloGradient = haloContext.createRadialGradient(
		128, 128, 10,
		128, 128, 128
	);

	haloGradient.addColorStop(0, 'rgba(215, 225, 255, 0.3)');
	haloGradient.addColorStop(0.3, 'rgba(175, 200, 255, 0.14)');
	haloGradient.addColorStop(0.65, 'rgba(130, 165, 230, 0.04)');
	haloGradient.addColorStop(1, 'rgba(120, 150, 220, 0)');

	haloContext.fillStyle = haloGradient;
	haloContext.fillRect(0, 0, 256, 256);

	const haloTexture = new THREE.CanvasTexture(haloCanvas);

	const halo = new THREE.Sprite(
		new THREE.SpriteMaterial({
			map: haloTexture,
			transparent: true,
			depthWrite: false,
			depthTest: false,
			fog: false
		})
	);

	halo.scale.set(16, 16, 1);
	moonGroup.add(halo);

	moonGroup.position.set(-12, 24, -42);

	scene.add(moonGroup);

	function dispose() {
		scene.remove(moonGroup);

		moonGeometry.dispose();
		moonMaterial.dispose();
		moonTexture.dispose();

		halo.material.dispose();
		haloTexture.dispose();
	}

	return { moonGroup, dispose };
}

export function createEnvironment(scene) {
	// Natural snowy terrain
	const groundGeometry = new THREE.PlaneGeometry(
		180, 180, 120, 120
	);

	groundGeometry.rotateX(-Math.PI / 2);

	const positions = groundGeometry.attributes.position;
	const colors = [];

	const snowShadow = new THREE.Color(0xa8bdd5);
	const snowWhite = new THREE.Color(0xeaf1fa);
	const snowColor = new THREE.Color();

	for (let i = 0; i < positions.count; i++) {
		const x = positions.getX(i);
		const z = positions.getZ(i);

		const distance = Math.sqrt(x * x + z * z);

		const t = THREE.MathUtils.clamp(
			(distance - 5) / 18, 0, 1
		);

		const blend = t * t * (3 - 2 * t);

		const elevation =
			Math.sin(x * 0.075) * Math.cos(z * 0.065) * 0.65 +
			Math.sin((x + z) * 0.045) * 0.35;

		positions.setY(i, elevation * blend);

		const shade = THREE.MathUtils.clamp(
			0.72 + elevation * 0.12, 0.6, 0.95
		);

		snowColor.copy(snowShadow).lerp(snowWhite, shade);

		colors.push(snowColor.r, snowColor.g, snowColor.b);
	}

	groundGeometry.setAttribute(
		'color',
		new THREE.Float32BufferAttribute(colors, 3)
	);

	groundGeometry.computeVertexNormals();

	const ground = new THREE.Mesh(
		groundGeometry,
		new THREE.MeshStandardMaterial({
			vertexColors: true,
			roughness: 1,
			metalness: 0
		})
	);

	ground.position.y = -0.08;
	ground.receiveShadow = true;

	scene.add(ground);

	// 360-degree night sky
	const { stars, update: updateStars } = createStars(scene);

	// Moon
	const { dispose: disposeMoon } = createMoon(scene);

	// Ambient illumination
	const ambientLight = new THREE.AmbientLight(
		0xb3c5df,
		0.8
	);
	scene.add(ambientLight);

	// Cool moonlight
	const moonLight = new THREE.DirectionalLight(0x9bbcff, 1.5);
	moonLight.position.set(-8, 12, 6);
	moonLight.castShadow = true;
	scene.add(moonLight);

	// Soft front-facing fill light
	const frontFillLight = new THREE.DirectionalLight(
		0xc5d9ff,
		1.2
	);

	frontFillLight.position.set(8, 10, 12);
	frontFillLight.castShadow = false;

	scene.add(frontFillLight);

	// Warm Christmas glow
	const warmLight = new THREE.PointLight(0xffa94d, 45, 20);
	warmLight.position.set(0, 5, 2);
	scene.add(warmLight);

	// Secondary golden fill
	const fillLight = new THREE.PointLight(0xffd28a, 18, 12);
	fillLight.position.set(5, 3, -5);
	scene.add(fillLight);

	// Christmas presents
	const presentData = [
		{ x: -2.5, z: 1.2, color: 0x9c263b, size: 0.9 },
		{ x: 2.3, z: 1.4, color: 0xd4ad65, size: 0.75 },
		{ x: -1.7, z: -1.5, color: 0x174b3c, size: 0.7 },
		{ x: 2.5, z: -1.2, color: 0x8b3150, size: 0.6 }
	];

	const presents = [];

	presentData.forEach((item, index) => {
		const gift = new THREE.Group();

		gift.position.set(item.x, 0, item.z);
		gift.rotation.y = Math.random() * Math.PI;

		gift.userData = {
			isGift: true,
			opened: false,
			index
		};

		const size = item.size * 1.3;
		const ribbonWidth = size * 0.12;
		const lidHeight = size * 0.16;

		const body = new THREE.Mesh(
			new THREE.BoxGeometry(size, size * 0.85, size),
			new THREE.MeshStandardMaterial({
				color: item.color,
				emissive: item.color,
				emissiveIntensity: 0.22,
				roughness: 0.4,
				metalness: 0.15
			})
		);

		body.position.y = size * 0.425;
		body.castShadow = true;
		body.receiveShadow = true;
		gift.add(body);

		const verticalRibbon = new THREE.Mesh(
			new THREE.BoxGeometry(
				ribbonWidth, size * 0.88, size * 1.01
			),
			new THREE.MeshStandardMaterial({
				color: 0xf2d28a,
				emissive: 0x9b6b25,
				emissiveIntensity: 0.35,
				metalness: 0.65,
				roughness: 0.3
			})
		);

		verticalRibbon.position.y = size * 0.425;
		gift.add(verticalRibbon);

		const horizontalRibbon = new THREE.Mesh(
			new THREE.BoxGeometry(
				size * 1.01, size * 0.88, ribbonWidth
			),
			new THREE.MeshStandardMaterial({
				color: 0xf2d28a,
				emissive: 0x9b6b25,
				emissiveIntensity: 0.35,
				metalness: 0.65,
				roughness: 0.3
			})
		);

		horizontalRibbon.position.y = size * 0.425;
		gift.add(horizontalRibbon);

		const lidPivot = new THREE.Group();

		lidPivot.position.set(0, size * 0.85, -size / 2);
		gift.add(lidPivot);

		const lid = new THREE.Mesh(
			new THREE.BoxGeometry(
				size * 1.08, lidHeight, size * 1.08
			),
			new THREE.MeshStandardMaterial({
				color: item.color,
				emissive: item.color,
				emissiveIntensity: 0.18,
				roughness: 0.35,
				metalness: 0.15
			})
		);

		lid.position.set(0, lidHeight / 2, size / 2);
		lid.castShadow = true;
		lid.receiveShadow = true;
		lidPivot.add(lid);

		const lidRibbon = new THREE.Mesh(
			new THREE.BoxGeometry(
				ribbonWidth, lidHeight * 1.05, size * 1.09
			),
			new THREE.MeshStandardMaterial({
				color: 0xf2d28a,
				emissive: 0x9b6b25,
				emissiveIntensity: 0.35,
				metalness: 0.7,
				roughness: 0.25
			})
		);

		lidRibbon.position.set(0, lidHeight / 2, size / 2);
		lidPivot.add(lidRibbon);

		const bowMaterial = new THREE.MeshStandardMaterial({
			color: 0xffdf9e,
			metalness: 0.6,
			roughness: 0.25
		});

		const bowLeft = new THREE.Mesh(
			new THREE.TorusGeometry(size * 0.13, size * 0.035, 8, 16),
			bowMaterial
		);

		bowLeft.position.set(-size * 0.1, lidHeight + size * 0.05, size / 2);
		bowLeft.rotation.y = Math.PI / 2;

		const bowRight = bowLeft.clone();
		bowRight.position.x = size * 0.1;
		bowRight.rotation.y = -Math.PI / 2;

		lidPivot.add(bowLeft, bowRight);

		gift.userData.lidPivot = lidPivot;

		scene.add(gift);
		presents.push(gift);
	});

	return {
		presents,
		update(elapsed) {
			updateStars(elapsed);
		},
		dispose() {
			scene.remove(ground);

			ground.geometry.dispose();
			ground.material.dispose();

			scene.remove(stars);
			stars.geometry.dispose();
			stars.material.dispose();

			disposeMoon();
		}
	};
}
