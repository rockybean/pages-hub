import {languages,validLanguage} from './locale-codes.js';

export const noticeTemplates=Object.freeze({
 'notice.maintenance':'服务器即将进入维护。请完成当前挑战并保存进度。',
 'notice.restored':'服务器维护已结束，可以继续游戏。',
 'notice.competitiveEve':'V2.0.9 竞技前夜已上线。章节战斗加入评价和最佳成绩，头像审核与聊天界面也已更新。',
 'notice.ageOfCompetition':'V2.1.0 竞技时代。打造竞技构筑并加入实时 1 对 1 对决。',
 'notice.networkPrologue':'V2.0.10 联机序章已上线。本次更新完善网络连接、云端同步和交易恢复。',
 'notice.interstellar':'V2.1.05 星际重构。指挥大厅、章节航线和局外界面已更新。',
 'notice.updated':'规则战争已更新。请刷新页面加载当前版本。'
});
export const validNoticeTemplate=key=>Object.hasOwn(noticeTemplates,key);
export const noticeLanguages=Object.keys(languages).filter(validLanguage);
