// Project-authored SVG artwork; dynamic controls never fall back to OS glyphs.
export function icon(name){return `<svg class="uiIcon" aria-hidden="true" viewBox="0 0 24 24"><use href="assets/ui-icons.svg#${name}"></use></svg>`}
export function setIcon(element,name,label){if(element.dataset.icon!==name){element.innerHTML=icon(name);element.dataset.icon=name;}if(label){element.setAttribute('aria-label',label);element.setAttribute('title',label);}}
