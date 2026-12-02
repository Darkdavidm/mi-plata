# MiPlata — Control de Gastos e Ingresos (COP)

Aplicación web multiusuario con inicio de sesión y base de datos en la nube en **Netlify** para llevar el control diario de ingresos y gastos en pesos colombianos (COP), con modo claro/oscuro, categorías personalizables, exportación a CSV, copias de respaldo en JSON y soporte offline (PWA).

## Arquitectura en Netlify

- **Autenticación por usuario:** `@netlify/identity` con registro abierto por correo y contraseña, recuperación de contraseña, invitaciones y botones OAuth opcionales.
- **Base de datos Postgres por usuario:** `@netlify/database` con migración automática en `netlify/database/migrations/20261202133000_init_miplata.sql`. Cada registro está aislado por `user_id`.
- **API Serverless:** Netlify Functions v2 en `netlify/functions/` (`/api/state`, `/api/transactions`, `/api/categories`).
- **Frontend:** empaquetado a `dist/` con `npm run build` (`scripts/build.mjs` + `esbuild`).

## Pasos de configuración en el panel de Netlify

1. **Activar Netlify Identity:** abre `https://app.netlify.com/projects/miplata-cop/identity` y haz clic en **Enable Identity**.
   - El registro queda **abierto** por defecto (*Open*).
   - Si deseas que las cuentas entren sin confirmar el correo primero, activa **Autoconfirm** en la pestaña de **Emails**.
2. **Hacer el proyecto público:** abre `https://app.netlify.com/projects/miplata-cop/configuration/general/#project-visibility` y cambia la visibilidad a **Public** para que cualquier persona a quien compartas el enlace pueda abrir la app y crear su cuenta.
3. **Migrar tus datos de `localhost:4173`:** descarga tu respaldo `.json` en local (**Respaldo / CSV → Guardar copia de respaldo (.json)**), inicia sesión en Netlify y súbelo desde **Respaldo / CSV → Restaurar copia de respaldo (.json)**.

## Desarrollo local

```bash
npm.cmd run build
npm.cmd test
npm.cmd start
```

En local (`http://localhost:4173`), si Netlify Identity no está activo, la app inicia automáticamente en **Modo local** usando `localStorage`.
