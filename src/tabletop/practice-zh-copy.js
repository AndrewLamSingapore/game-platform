export const regionsZh = Object.freeze({
 gatehouse:['城门','古老拱门守望着破碎的封印。'],
 'lantern-market':['灯笼集市','商人在烛光下低声交易。'],
 watchtower:['瞭望塔','倒下的钟指向遗失的守护之钥。'],
 'whisper-grove':['低语林','银叶树中藏有一次性补给。'],
 'old-archive':['古老档案馆','遗忘的封印几何图案等待解读。'],
 'ashfield-crossing':['灰野渡口','哨兵要求通行证明或承诺。']
});
export const cardsZh = Object.freeze({
 scout:['灯踪','沿遗忘的小径探索，额外抽取一张卡牌。'],
 focus:['静默几何','访问瞭望塔之后，在古老档案馆解读钥匙。'],
 guard:['钢铁意志','在灰野渡口应对哨兵。'],
 parley:['守护者的承诺','说服哨兵允许通行。'],
 mend:['织印之线','带着守护之钥返回城门，修复封印。']
});
export const objectivesZh=Object.freeze({watchtower:'寻找瞭望塔线索',wardKey:'找回守护之钥',sealRestored:'修复城门封印'});
const errors=Object.freeze({local_save_invalid:'本机存档无效或不兼容。请明确选择是否清除。',local_save_unavailable:'设备存储不可用，行动未提交。',local_save_changed:'其他标签页修改了存档，请重新读取。',local_save_missing:'找不到本机存档。',local_save_full:'256 次行动的存档已满。请明确选择是否清除。',nonadjacent_move:'只能移动至相邻区域。',insufficient_action_points:'行动点不足，请结束回合。',card_not_in_hand:'该卡牌已不在手牌中。',unknown_card:'请选择当前手牌中的卡牌。',session_finished:'本次冒险已结束，请重新开始。',session_not_finished:'请先完成本次冒险。',ward_key_prerequisite:'须先访问瞭望塔，再在档案馆使用静默几何。',no_crossing_to_resolve:'该卡牌只能用于尚未解决的哨兵遭遇。',resolve_crossing_first:'移动前须解决哨兵遭遇。',seal_prerequisite:'须带着守护之钥返回城门。',practice_not_started:'请先开始练习。'});
export const errorZh=code=>Object.hasOwn(errors,code)?errors[code]:'行动未提交，规则错误：'+String(code||'unknown');
export const statusZh=state=>state.status==='won'?'胜利 · 封印已修复':state.status==='lost'?'失败 · 冒险结束':state.events.guardPending?'遭遇 · 哨兵等待回应':'任务进行中';
