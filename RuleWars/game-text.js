import {localizedSpan,localizedText} from './i18n.js';

export function entityKey(kind,id){return 'entity.'+kind+'.'+id;}
export function entityName(kind,id){return localizedText(entityKey(kind,id));}
export function entityLabel(kind,id){return localizedSpan(entityKey(kind,id));}
