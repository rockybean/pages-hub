import {localizedText as t} from '../../i18n.js';
import {escapeMarkup} from '../../ui/components/controls.js';

export function messageAction(channel,id){
 const attrs=channel==='chat'?'data-chat="message-menu"':'data-social="dm-more" data-id="'+id+'"';
 return '<button type="button" class="message-overflow" '+attrs+' aria-label="'+escapeMarkup(t('chat209.actions'))+'"><span aria-hidden="true"><i></i><i></i><i></i></span></button>';
}
