import {pixelIcon} from './controls.js';

export function stationDialog({title,body,icon='work',labelId='station-dialog-title',close='',klass=''}) {
 return '<section class="panel station-dialog '+klass+'" role="dialog" aria-modal="true" aria-labelledby="'+labelId+'"><header>'+
  pixelIcon(icon)+'<h2 id="'+labelId+'">'+title+'</h2>'+close+'</header><div class="station-dialog-content">'+body+'</div></section>';
}
