@AGENTS.md

## Directivas del Repositorio
- **Nunca** usar emojis en los comentarios ni en los commits
- **Nunca** agregar el coauthored con claude o gemini a mis commits
- **Siempre** responder en español.
- **Siempre** iniciar los mensajes de commit con letra mayúscula.
- Usar **EXCLUSIVAMENTE** el sistema de color `oklch` para cualquier declaración de color (evitar Hexadecimal, RGB, HSL, etc). React Native no entiende `oklch()`: los colores se escriben con el helper `oklch('L% C H')` de `src/constants/oklch.js`, que los convierte en tiempo de carga. En `app.config.ts` se usa `oklchAHex()` porque iOS y Android solo aceptan hex en la configuración nativa.
- **Nunca** declarar colores sueltos en componentes: salen de `src/constants/theme.ts` (`Paleta` y los aliases semánticos de `Colors`).
- El design system es un port de `main/static/base.css` del repo `southern-honey-group` (app web). Si cambia un token allá, se copia el mismo string `oklch` acá.
- Tipografía: Plus Jakarta Sans. Con fuentes propias React Native no sintetiza pesos, así que se usa `FontFamily.<peso>` en vez de `fontWeight`.
- La app es solo de modo claro, igual que la web.
- **Siempre** que un `TextInput` lleve una fuente menor a 16px, mantener el piso de 16px: iOS hace zoom en campos con fuente menor en vistas web, y en la app conviene el mismo piso por legibilidad en el campo.
