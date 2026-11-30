import * as THREE from 'three'

export function startLogo3D() {
  const host = document.querySelector<HTMLElement>('.cover-logo')
  if (!host || host.dataset.logo3d === 'ready' ||
      host.dataset.logo3d === 'loading') return

  host.dataset.logo3d = 'loading'

  const loader = new THREE.TextureLoader()

  Promise.all([
    new Promise<THREE.Texture>((resolve, reject) =>
      loader.load('/images/1795292679608.jpg', resolve, undefined, reject)
    ),
    new Promise<THREE.Texture>((resolve, reject) =>
      loader.load('/images/ddm-relieve.png', resolve, undefined, reject)
    )
  ]).then(([original, mask]) => {
    const originalImage = original.image as HTMLImageElement
    const maskImage = mask.image as HTMLImageElement

    original.colorSpace = THREE.SRGBColorSpace
    original.anisotropy = 8

    const width = 9
    const height = width * originalImage.height / originalImage.width
    const depth = 0.34
    const bevel = 0.07
    const radius = 0.22

    // Crear la máscara conservando la transparencia original.
    const maskCanvas = document.createElement('canvas')
    maskCanvas.width = maskImage.width
    maskCanvas.height = maskImage.height

    const maskContext = maskCanvas.getContext('2d')!
    maskContext.drawImage(maskImage, 0, 0)

    const maskPixels = maskContext.getImageData(
      0, 0, maskCanvas.width, maskCanvas.height
    )

    for (let i = 0; i < maskPixels.data.length; i += 4) {
      maskPixels.data[i] = 255
      maskPixels.data[i + 1] = 255
      maskPixels.data[i + 2] = 255
    }

    maskContext.putImageData(maskPixels, 0, 0)

    const alphaTexture = new THREE.CanvasTexture(maskCanvas)

    // Recortar el diseño original usando la silueta.
    const faceCanvas = document.createElement('canvas')
    faceCanvas.width = originalImage.width
    faceCanvas.height = originalImage.height

    const faceContext = faceCanvas.getContext('2d')!
    faceContext.drawImage(
      originalImage, 0, 0,
      faceCanvas.width, faceCanvas.height
    )
    faceContext.globalCompositeOperation = 'destination-in'
    faceContext.drawImage(
      maskImage, 0, 0,
      faceCanvas.width, faceCanvas.height
    )

    const raisedTexture = new THREE.CanvasTexture(faceCanvas)
    raisedTexture.colorSpace = THREE.SRGBColorSpace
    raisedTexture.anisotropy = 8

    let renderer: THREE.WebGLRenderer

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      })
    } catch {
      host.dataset.logo3d = 'error'
      return
    }

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(38, 2, 0.1, 100)
    const group = new THREE.Group()

    // PLACA METÁLICA CON ESQUINAS REDONDEADAS.
    const shape = new THREE.Shape()

    const w = width + 0.16
    const h = height + 0.16
    const r = radius

    shape.moveTo(-w / 2 + r, -h / 2)
    shape.lineTo(w / 2 - r, -h / 2)
    shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r)
    shape.lineTo(w / 2, h / 2 - r)
    shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
    shape.lineTo(-w / 2 + r, h / 2)
    shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r)
    shape.lineTo(-w / 2, -h / 2 + r)
    shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)

    const plateGeometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
      curveSegments: 12
    })

    plateGeometry.center()

    const plate = new THREE.Mesh(
      plateGeometry,
      new THREE.MeshStandardMaterial({
        color: 0x9ba5a3,
        metalness: 0.88,
        roughness: 0.23
      })
    )

    group.add(plate)

    const frontZ = depth / 2 + bevel + 0.008

    // FONDO ORIGINAL COMPLETO.
    const baseFace = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        map: original,
        toneMapped: false
      })
    )

    baseFace.position.z = frontZ
    group.add(baseFace)

    // LATERALES DEL RELIEVE DE LA SILUETA.
    const reliefGeometry = new THREE.PlaneGeometry(width, height)

    for (let i = 0; i < 8; i++) {
      const side = new THREE.Mesh(
        reliefGeometry,
        new THREE.MeshBasicMaterial({
          map: alphaTexture,
          color: i < 4 ? 0x28352e : 0x8b9991,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      )

      side.position.z = frontZ + 0.012 + i * 0.014
      group.add(side)
    }

    // CARA SUPERIOR DEL RELIEVE CON EL LOGO ORIGINAL.
    const raisedFace = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        map: raisedTexture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide
      })
    )

    raisedFace.position.z = frontZ + 0.125
    group.add(raisedFace)

    // CARA POSTERIOR.
    const backFace = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        map: original,
        toneMapped: false,
        side: THREE.DoubleSide
      })
    )

    backFace.position.z = -depth / 2 - bevel - 0.008
    backFace.rotation.y = Math.PI
    group.add(backFace)

    scene.add(group)

    // ILUMINACIÓN.
    scene.add(new THREE.AmbientLight(0xffffff, 1.15))

    const light = new THREE.DirectionalLight(0xffffff, 2.8)
    light.position.set(-4, 5, 8)
    scene.add(light)

    const greenLight = new THREE.PointLight(0x8cff32, 12, 25)
    greenLight.position.set(-4, 2, 4)
    scene.add(greenLight)

    const silverLight = new THREE.PointLight(0xffffff, 18, 25)
    silverLight.position.set(4, 3, -5)
    scene.add(silverLight)

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NoToneMapping
    renderer.domElement.className = 'ddm-3d-canvas'
    renderer.domElement.style.touchAction = 'none'

    host.appendChild(renderer.domElement)
    host.classList.add('logo-3d-ready')
    host.dataset.logo3d = 'ready'

    // CONTROL TÁCTIL.
    let dragging = false
    let lastX = 0
    let lastY = 0
    let velocityX = 0
    let velocityY = 0
    let lastTime = 0

    const canvas = renderer.domElement

    canvas.addEventListener('pointerdown', event => {
      dragging = true
      lastX = event.clientX
      lastY = event.clientY
      velocityX = 0
      velocityY = 0
      canvas.setPointerCapture(event.pointerId)
    })

    canvas.addEventListener('pointermove', event => {
      if (!dragging) return

      const dx = event.clientX - lastX
      const dy = event.clientY - lastY

      velocityY = dx * 0.008
      velocityX = dy * 0.008

      group.rotation.y += velocityY
      group.rotation.x += velocityX

      lastX = event.clientX
      lastY = event.clientY
    })

    const release = () => {
      dragging = false
    }

    canvas.addEventListener('pointerup', release)
    canvas.addEventListener('pointercancel', release)

    // ADAPTACIÓN AL TAMAÑO DE PANTALLA.
    const resize = () => {
      const cw = host.clientWidth
      const ch = host.clientHeight
      if (!cw || !ch) return

      renderer.setSize(cw, ch)
      camera.aspect = cw / ch

      const fov = 38 * Math.PI / 180
      const distance = Math.max(
        (height + 0.8) / (2 * Math.tan(fov / 2)),
        (width + 0.8) / (2 * Math.tan(fov / 2) * camera.aspect)
      )

      camera.position.set(0, 0, distance * 1.3)
      camera.lookAt(0, 0, 0)
    }

    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()

    // ROTACIÓN AUTOMÁTICA E INERCIA.
    function animate(time: number) {
      requestAnimationFrame(animate)

      const delta = Math.min(
        (time - (lastTime || time)) / 16.67,
        2
      )

      lastTime = time

      if (!dragging) {
        group.rotation.y += velocityY * delta
        group.rotation.x += velocityX * delta

        velocityX *= 0.94
        velocityY *= 0.94

        if (
          Math.abs(velocityX) < 0.0005 &&
          Math.abs(velocityY) < 0.0005
        ) {
          group.rotation.y += 0.0025 * delta
        }
      }

      renderer.render(scene, camera)
    }

    requestAnimationFrame(animate)
  }).catch(error => {
    console.error('Error al cargar el logo 3D:', error)
    host.dataset.logo3d = 'error'
  })
}
