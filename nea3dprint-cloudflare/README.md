# NEA3DPRINT · Sistema de Control del Negocio (Cloudflare Pages + KV)

Aplicación web privada para **NEA3DPRINT** con contraseña única y sincronización en la nube entre celular y computadora mediante **Cloudflare Pages + Cloudflare KV**.

## Estructura del proyecto
- `public/index.html`: Interfaz completa con estilo NEA3DPRINT (Resumen, Ventas, Pedidos, Gastos, Clientes con WhatsApp, Productos y Stock separado por tamaño).
- `functions/api/auth.js`: Validación segura de contraseña única (`APP_PASSWORD`) mediante firma criptográfica HMAC SHA-256.
- `functions/api/data.js`: Sincronización automática en la nube con **Cloudflare KV** (`NEA3D_KV`) y respaldos diarios automáticos de 30 días (también soporta D1 `NEA3D_DB`).

---

## Paso a paso para subirlo a GitHub y conectarlo a Cloudflare (5 minutos)

### 1. Subir a GitHub
1. Creá un repositorio **Privado** en tu cuenta de GitHub llamado `nea3dprint-control`.
2. Subí todos los archivos y carpetas de este ZIP (`public/`, `functions/`, `package.json`, `wrangler.toml`, `README.md`) manteniendo las carpetas tal cual están.

### 2. Crear la base de datos en Cloudflare KV
1. Entrá a tu panel de **Cloudflare**.
2. En el menú izquierdo, andá a **Storage & Databases** → **KV**.
3. Tocá **Create a namespace** y ponele de nombre `NEA3D_KV` → **Add**.

### 3. Crear el proyecto en Cloudflare Pages
1. En el menú izquierdo de Cloudflare, andá a **Compute (Workers & Pages)** → **Create** → pestaña **Pages** → **Connect to Git**.
2. Elegí tu repositorio `nea3dprint-control`.
3. En **Build settings**:
   - **Framework preset**: `None`
   - **Build command**: *(dejalo vacío)*
   - **Build output directory**: `public`
4. Tocá **Save and Deploy**.

### 4. Configurar tu Contraseña y conectar la Base de Datos
1. Una vez creado el proyecto en Pages, entrá a la pestaña **Settings** de ese proyecto:
2. **Contraseña**: Andá a **Variables and Secrets** → **Add** → elegí **Secret**:
   - Variable name: `APP_PASSWORD`
   - Value: *(escribí la contraseña que vos quieras usar para entrar)* → **Save**.
3. **Base de datos KV**: Ahí mismo en Settings, andá a **Bindings** → **Add** → **KV Namespace**:
   - Variable name: `NEA3D_KV` *(exactamente así en mayúsculas)*
   - KV namespace: seleccioná `NEA3D_KV` → **Save**.
4. Para aplicar los cambios: andá a la pestaña **Deployments**, tocá los tres puntitos `⋯` del último despliegue y elegí **Retry deployment**.

¡Listo! Entrás desde el link `.pages.dev` (o tu propio subdominio) en tu celular y en tu compu con tu clave, y todo queda sincronizado al instante.
