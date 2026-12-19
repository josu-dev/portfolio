---
title: "El mate de Josu: IA 100% en el navegador con TanStack AI y WebGPU"
subtitle: "Cómo combinamos Chrome Prompt API, WebLLM local y una escena 3D persistente en TanStack Start desplegada en Cloudflare Workers."
category: "Arquitectura"
publishedAt: "2026-01-18"
dateLabel: "18 de enero"
readingTimeMinutes: 5
tags:
  - TanStackStart
  - WebGPU
  - ThreeJS
  - Cloudflare
featured: false
repoUrl: "https://github.com/josu-dev"
repoLabel: "Ver repos en GitHub"
mateGreeting: "¡Ey! Este post habla de cómo funciono por dentro. 🧉 Preguntame sobre WebGPU, Prompt API o cómo mantengo la escena 3D al navegar."
quickPrompts:
  - label: "¿Cómo elegís el motor de IA?"
    prompt: "¿Cómo decide El mate de Josu si usar Chrome Prompt API, WebLLM o el modo instantáneo local?"
  - label: "¿Cómo funciona la escena 3D?"
    prompt: "¿Cómo se mantiene viva la escena 3D de El mate de Josu cuando navegás entre rutas en TanStack Start?"
  - label: "¿Qué corre en Cloudflare?"
    prompt: "¿Qué parte de este portfolio se prerenderiza estáticamente y qué corre en Cloudflare Workers?"
  - label: "Ver código en GitHub"
    href: "https://github.com/josu-dev"
---

Cuando diseñé este portfolio quería evitar el patrón clásico de un chatbot pegado a una API externa con claves en el servidor. La pregunta fue directa: **¿puede el asistente correr 100% en el dispositivo del visitante y sentirse parte física de la escena?**

## Tres niveles de ejecución en el cliente

En lugar de asumir que todos los navegadores tienen el mismo soporte, la conexión de **TanStack AI** negocia automáticamente entre tres motores locales:

```ts
// Orden de resolución 100% on-device
// 1. Chrome / Edge Built-in Prompt API (cero descarga adicional)
// 2. WebLLM sobre WebGPU (LFM 2.5 / Qwen 3.5 con razonamiento)
// 3. Motor local instantáneo grounded en los datos del estudio
```

Si un motor falla o todavía está descargando pesos en caché, el adaptador hace fallback transparente sin romper el stream de mensajes ni enviar prompts a terceros.

## Escena 3D persistente y rutas prerenderizadas

En TanStack Start, el `<MateCanvas>` se monta una sola vez dentro del `StudioShell` del root route. Al navegar entre Inicio, Proyectos, Blog y Contacto:

- **No se reinicia el contexto WebGL**: el mate procedural, los shaders del piso y la iluminación HDRI permanecen montados.
- **Coreografía de cámara por ruta**: cada página define su `sceneMode` y un slot de anclaje (`stageAnchorRef`). La cámara interpola con una curva `easeInOutQuart` de `1.05s` mientras el aro luminoso acompaña la transición.
- **HTML prerenderizado en el edge**: las entradas del blog se compilan con Content Collections y `@tanstack/markdown` en tiempo de build y se prerenderizan en HTML estático servido directamente desde Cloudflare.
