// Etiqueta BCP 47 para Intl a partir del idioma de la app.
export function localeTag(lang) {
  return { en: 'en-US', fr: 'fr-FR' }[lang] || 'es-ES';
}
