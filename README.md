# GARA — Landing

Landing page de **GARA**, el portal web que acerca la supercomputación a la biomedicina:
predice y analiza estructuras de proteínas y complejos moleculares (AlphaFold2, ESMFold,
OpenFold y Boltz) sobre el CESGA FinisTerrae III.

🔗 **Producción:** https://gara-citius-camelia.vercel.app

## Stack

Sitio estático, sin dependencias ni build:

- `index.html` — landing principal
- `gara/landing.css` — estilos
- `gara/landing.js` — interacciones (vanilla JS, mejora progresiva)
- `Gara.html` — presentación (`/presentacion`)
- `assets/` — imágenes, logos y vídeo
- `vercel.json` — rewrites y `cleanUrls`

## Desarrollo local

Al ser estático, basta con servir la carpeta:

```bash
python3 -m http.server 8000
# o
npx serve .
```

Y abrir http://localhost:8000

## Despliegue

Desplegado en Vercel:

```bash
vercel --prod
```

## Ecosistema

Un proyecto de la Cátedra CAMELIA — USC · Plexus, con CESGA, CiTIUS y CiMUS.
