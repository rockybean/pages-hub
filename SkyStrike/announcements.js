'use strict';
$('announcementsButton').onclick=()=>{if(state==='playing')pause();$('announcementsDialog').showModal()};
$('closeAnnouncements').onclick=()=>$('announcementsDialog').close();
