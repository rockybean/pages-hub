import {volumes} from './courses105.js'
import { courses } from './curriculum.js'
const beethoven = '路德维希·凡·贝多芬'
const elise = {
  id: 'elise',
  title: '致爱丽丝',
  sub: 'Für Elise · WoO 59',
  level: '中级',
  by: beethoven,
  tempo: 72,
  source:
    'Breitkopf & Härtel · 1888 / Mutopia 931 · CC0。按演奏顺序展开，弱起单列为第 1 小节。',
  intro:
    '这首 a 小调小品里，开头两个相邻的音像一句轻轻的问候。对照中段的密集跑动和低音反复，听最后一次问候怎样回到安静。',
  lessons: courses.elise,
}
const minuet = {
  id: 'minuet',
  title: 'G 大调小步舞曲',
  level: '初级',
  sub: 'Menuet in G · BWV Anh.114',
  tempo: 100,
  by: '克里斯蒂安·佩措尔德',
  intro:
    '这首舞曲收录在安娜·玛格达莱娜的键盘曲集里。试着用三步走出它的节拍，第一步稳，后两步轻。',
  source:
    'Bach-Gesellschaft · XLIII/2 / Mutopia 75 · CC0。两段各反复一次，展开为 64 小节。',
  lessons: courses.minuet,
}
export const study = {
  ...elise,
  id: 'elise-study',
  title: '致爱丽丝 · 入门片段',
  level: '初级',
  tempo: 54,
  source: '基于 1888 版主题的琴序原创简化伴奏，仅开头 9 小节。',
  intro: '用左手长音替代分解伴奏，先熟悉右手的交替动作。',
  lessons: [
    ['入门合奏', 1, 9, '双手', '第 3 小节左手按住 A2，右手从 A4 落下再接 C4。'],
  ],
}
import {newWorks} from './courses108.js'
import { classics } from './courses110.js'
export const additions = [elise, minuet,...volumes,...newWorks,...classics]
