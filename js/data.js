/* ============================================================
   《第101种理由》—— 剧本数据 (STORY) + 人物配置 (CHARACTERS)
   纯数据，供 engine.js / voice.js / tools/story_parser.py 消费。
   无构建步骤，经典脚本全局变量。
   故事改编自真实人物与报道（见 STORY.finale.links 溯源）。
   ============================================================ */

/* ---------- 人物配置（参数化 SVG 立绘输入） ----------
   age: young | mid | old | child
   hair: short | long | bun | bald | braid | ponytail
   pose: stand | sit | lying
   expr: neutral | smile | shy | sad | cry | surprised | angry | thinking
         | sleep | love | tender | grief | fear
   voice: { id:'zh-CN-...Neural', rate:'+0%', pitch:'+0Hz' }  —— edge-tts 参数
*/
const CHARACTERS = {
  /* 第一章 · 地铁站口 */
  mudan:     { name:'牡丹', gender:'f', age:'mid', hair:'long',  hairColor:'#3a2a22', skin:'#f4c8a4', outfit:'#b06a4a', pose:'stand', expr:'calm',
    voice:{ id:'zh-CN-XiaoxiaoNeural', rate:'-10%', pitch:'-4Hz' } },
  abao:      { name:'阿宝', gender:'m', age:'mid', hair:'short', hairColor:'#2b2320', skin:'#f0bf95', outfit:'#4a5a72', pose:'stand', expr:'smile',
    voice:{ id:'zh-CN-YunjianNeural', rate:'-6%', pitch:'+0Hz' } },

  /* 第二章 · 一封写进生命的信 */
  shi_lihua: { name:'石立华', gender:'m', age:'old', hair:'white', hairColor:'#e9e6df', skin:'#e3c39c', outfit:'#5a6a7a', pose:'sit', expr:'tender', wrinkles:true,
    voice:{ id:'zh-CN-YunyangNeural', rate:'-12%', pitch:'-10Hz' } },
  zhang_meilan:{ name:'张梅兰', gender:'f', age:'old', hair:'white', hairColor:'#e9e6df', skin:'#e3c39c', outfit:'#9a8a7a', pose:'sit', expr:'smile', wrinkles:true,
    voice:{ id:'zh-CN-XiaoxiaoNeural', rate:'-18%', pitch:'-14Hz' } },

  /* 第三章 · 你为我洗衣，我为你养老 */
  ji_guanbing:{ name:'吉官兵', gender:'m', age:'mid', hair:'short', hairColor:'#3a332c', skin:'#ecc59c', outfit:'#4a5560', pose:'stand', expr:'calm',
    voice:{ id:'zh-CN-YunjianNeural', rate:'-6%', pitch:'+0Hz' } },
  dong_deguo:{ name:'董德贵', gender:'m', age:'old', hair:'white', hairColor:'#e9e6df', skin:'#e3c39c', outfit:'#6a5a44', pose:'stand', expr:'calm', wrinkles:true,
    voice:null },

  /* 第四章 · 爱情天梯 */
  liu_young:  { name:'刘国江', gender:'m', age:'young', hair:'short', hairColor:'#2b2320', skin:'#f0bf95', outfit:'#5a4a3a', pose:'stand', expr:'calm',
    voice:{ id:'zh-CN-YunxiNeural', rate:'+0%', pitch:'+0Hz' } },
  liu_old:    { name:'刘国江', gender:'m', age:'old', hair:'white', hairColor:'#e9e6df', skin:'#e3c39c', outfit:'#6a5a44', pose:'stand', expr:'calm', wrinkles:true,
    voice:{ id:'zh-CN-YunyangNeural', rate:'-12%', pitch:'-10Hz' } },
  xu_young:   { name:'徐朝清', gender:'f', age:'young', hair:'bun', hairColor:'#2b2320', skin:'#f4c8a4', outfit:'#7a5a4a', pose:'stand', expr:'sad',
    voice:{ id:'zh-CN-XiaoxiaoNeural', rate:'-2%', pitch:'+0Hz' } },
  xu_old:     { name:'徐朝清', gender:'f', age:'old', hair:'white', hairColor:'#e9e6df', skin:'#e3c39c', outfit:'#8a7a64', pose:'stand', expr:'calm', wrinkles:true,
    voice:{ id:'zh-CN-XiaoxiaoNeural', rate:'-18%', pitch:'-14Hz' } },

  /* 第五章 · 你是我的眼睛 */
  li_juxin:   { name:'李居鑫', gender:'m', age:'mid', hair:'short', hairColor:'#3a332c', skin:'#ecc59c', outfit:'#4a5560', pose:'stand', expr:'calm',
    voice:{ id:'zh-CN-YunjianNeural', rate:'-6%', pitch:'+0Hz' } },
  zhang_xiying:{ name:'张锡英', gender:'f', age:'mid', hair:'long', hairColor:'#3a2a22', skin:'#f4c8a4', outfit:'#a06070', pose:'sit', expr:'calm',
    voice:{ id:'zh-CN-XiaoxiaoNeural', rate:'-10%', pitch:'-4Hz' } },

  /* 第六章 · 千里之外，我来娶你 */
  wang_cong:  { name:'王聪', gender:'m', age:'old', hair:'white', hairColor:'#e9e6df', skin:'#e3c39c', outfit:'#5a6a7a', pose:'stand', expr:'calm', wrinkles:true,
    voice:{ id:'zh-CN-YunyangNeural', rate:'-12%', pitch:'-10Hz' } },
  li_cuihua:  { name:'李翠花', gender:'f', age:'old', hair:'white', hairColor:'#e9e6df', skin:'#e3c39c', outfit:'#8a7a64', pose:'stand', expr:'calm', wrinkles:true,
    voice:{ id:'zh-CN-XiaoxiaoNeural', rate:'-16%', pitch:'-12Hz' } },

  /* 第七章 · 大山里的婚礼 */
  lin_xiao:   { name:'林晓', gender:'f', age:'young', hair:'long', hairColor:'#3a2a22', skin:'#f6c9a8', outfit:'#a06a5a', pose:'stand', expr:'smile',
    voice:{ id:'zh-CN-XiaoxiaoNeural', rate:'-2%', pitch:'+0Hz' } },
  chen_mo:    { name:'陈默', gender:'m', age:'young', hair:'short', hairColor:'#2b2320', skin:'#f0bf95', outfit:'#6a7a5a', pose:'stand', expr:'calm',
    voice:{ id:'zh-CN-YunxiNeural', rate:'+0%', pitch:'+0Hz' } },

  /* 第八章 · 我是他的脑，他是我的脚 */
  huang_daqing:{ name:'黄达庆', gender:'m', age:'old', hair:'white', hairColor:'#e9e6df', skin:'#e3c39c', outfit:'#5a7a5a', pose:'stand', expr:'smile', wrinkles:true,
    voice:{ id:'zh-CN-YunyangNeural', rate:'-14%', pitch:'-8Hz' } },
  ke_meie:    { name:'柯美娥', gender:'f', age:'old', hair:'white', hairColor:'#e9e6df', skin:'#e3c39c', outfit:'#9a6a5a', pose:'sit', expr:'tender', wrinkles:true,
    voice:{ id:'zh-CN-XiaoxiaoNeural', rate:'-16%', pitch:'-12Hz' } }
};

/* ---------- 非角色说话者 → 音色 ----------
   speaker 名为空字符串时代表旁白。 */
const VOICE_BY_NAME = {
  '':      { id:'zh-CN-XiaoxiaoNeural', rate:'-12%', pitch:'-2Hz' },
  '旁白':   { id:'zh-CN-XiaoxiaoNeural', rate:'-12%', pitch:'-2Hz' },
  '女儿':   { id:'zh-CN-XiaoyiNeural',  rate:'+6%',  pitch:'+0Hz' },
  '校长':   { id:'zh-CN-YunjianNeural', rate:'-6%',  pitch:'+0Hz' },
  '村民':   { id:'zh-CN-YunjianNeural', rate:'-4%',  pitch:'+0Hz' }
};

/* ---------- 剧本结构 ---------- */
const STORY = {
  title: '第101种理由',
  subtitle: '一个关于爱的叙事游戏',
  qixiBadge: '七夕献礼 · 农历七月初七',

  /* 开屏手写文字 */
  opening: {
    lines: [
      '这些故事，都不是编出来的。',
      '它们散落在真实的人间——',
      '地铁站口、老宅、集镇、深山、病房、火车站、大山、海边的老街。',
      '爱，从来不止一种样子。',
      '我把这几种，讲给你听。'
    ]
  },

  /* 序章记忆卡片 */
  prologue: {
    narration: '爱不只是浪漫。它可以是一句“我扶你一下”，可以是半世纪的情书，可以是没有血缘的父子，可以是六千级石阶，可以是“我是你的眼睛”，也可以是“我是他的脑，他是我的脚”。这8个瞬间，都来自真实的人间。',
    cards: [
      { year:'北京', place:'地铁站口', title:'我扶你一下' },
      { year:'桐庐', place:'老宅', title:'一封写进生命的信' },
      { year:'宜昌', place:'集镇', title:'你为我洗衣，我为你养老' },
      { year:'重庆', place:'深山', title:'爱情天梯' },
      { year:'青岛', place:'病房', title:'你是我的眼睛' },
      { year:'菏泽', place:'山村', title:'千里之外，我来娶你' },
      { year:'大山', place:'村小', title:'大山里的婚礼' },
      { year:'舟山', place:'定海老街', title:'我是他的脑，他是我的脚' },
      { year:'？？',   place:'？？',  title:'？？', mystery:true }
    ]
  },

  /* 游戏介绍页 */
  intro: {
    badge: '七夕献礼 · 农历七月初七',
    heading: '在七夕这天，把 8 个来自真实人间的故事送给你。',
    about: [
      '这 8 个故事，都改编自真实的人和事。它们不是英雄传奇，而是普通人用一生写下的一句话。',
      '爱有无数种样子：半世纪的情书、没有血缘的父子、六千级石阶、“我是他的脑，他是我的脚”……我们把它们，慢慢讲给你听。'
    ],
    playTips: [
      '点击 / 轻触屏幕：推进剧情、跳过打字机、确认选项。',
      '部分节点出现双选项，只影响情绪细节，不改变结局。',
      '右上角菜单：继续 / 从头开始 / 音乐 / 配音 / 游戏介绍。',
      '片尾附有每个故事的原型与延伸观看链接。'
    ],
    voiceNote: [
      '本作台词采用 AI 配音（离线语音文件）；无法播放时自动回退为浏览器语音。',
      '可在菜单中随时开关配音。'
    ],
    thanks: [
      '谢谢每一个愿意相信爱的人。',
      '愿你的人生里，也有一份值得讲给人听的爱。'
    ]
  },

  /* 8 个章节（改编自真实案例） */
  chapters: [

    /* ===== 第一章：地铁站口 · 我扶你一下 ===== */
    {
      id:1, title:'我扶你一下', mood:'sweet', bgm:'sweet',
      scenes: [
        {
          bg:'citynight', sfx:'city', parallax:true,
          actors:[ {char:'mudan', side:'left', expr:'calm'}, {char:'abao', side:'right', expr:'smile'} ],
          lines:[
            { speaker:'', text:'地铁站口，永远是人来人往。她在西边摆水果摊，他在东边卖早点，隔着一道斑马线，各过各的日子。', mono:true },
            { speaker:'', text:'认识之前，他们一天也说不上几句话。只是每天凌晨四点，总能在同一家批发市场里碰到。', mono:true },
            { speaker:'', text:'那天夏天特别热，太阳把柏油路晒得发软。她正弯腰码西瓜，忽然眼前一黑，整个人倒了下去。', mono:true },
            { speaker:'阿宝', text:'让一让！让一让！' },
            { speaker:'', text:'第一个冲过来扶她的，是他。他把她半背半架着送到阴凉处，又是掐人中，又是递水。', mono:true },
            { speaker:'阿宝', text:'大姐，你没事吧？要不要上医院？' },
            { speaker:'牡丹', text:'没事没事……就是头有点晕。谢谢你啊，兄弟。' }
          ],
          lines2:[
            { speaker:'', text:'从那天起，他每天收摊前，都会绕过来，帮她把没卖完的水果搬上车。', mono:true, bg:'market' },
            { speaker:'', text:'她把最后一筐西瓜搬上三轮车，他递过来一瓶水。她没接，却把最红的一个西瓜，往他那边推了推。', mono:true },
            { speaker:'', text:'再后来，两个人一起租了间小屋，一起进货，一起在凌晨四点的批发市场里挑最新鲜的橙子。', mono:true }
          ],
          choice: {
            prompt:'（牡丹的选择）',
            options:[
              { text:'主动开口：咱俩搭伙过吧', tag:'A', result:[
                { speaker:'牡丹', text:'要不……咱俩搭伙过吧。一个人进货，太累。' },
                { speaker:'阿宝', text:'行。其实我早想说了，就怕你笑话我。' },
                { speaker:'', text:'两个人对视一眼，都笑了。摊子还是那两个摊子，日子却从此有了照应。', mono:true },
                { speaker:'', text:'第二天清晨，他的早点摊上，多了一碗热粥。', mono:true }
              ] },
              { text:'等他先说', tag:'B', result:[
                { speaker:'', text:'她没开口，只是每天把他搬上车的水果，挑最好的留一份给他。', mono:true },
                { speaker:'阿宝', text:'别老给我留。你一个人，吃得了多少？' },
                { speaker:'牡丹', text:'那你天天帮我搬，我总得有点表示。' },
                { speaker:'', text:'推来让去，谁也没说破。可摊子还是那两个摊子，日子却从此有了照应。', mono:true },
                { speaker:'', text:'第二天清晨，他的早点摊上，多了一碗热粥。', mono:true }
              ] }
            ]
          },
          endCard:'爱不一定是轰轰烈烈。有时候，它就是从“我扶你一下”开始的。'
        }
      ],
      transition: { narration:'有些爱，是从一句“我扶你一下”开始的。而有些爱，要用一辈子，一个字一个字地写。' }
    },

    /* ===== 第二章：一封写进生命的信 ===== */
    {
      id:2, title:'一封写进生命的信', mood:'reunion', bgm:'reunion',
      scenes: [
        {
          bg:'room', sfx:'none', parallax:false,
          actors:[ {char:'shi_lihua', side:'left', expr:'tender'}, {char:'zhang_meilan', side:'right', expr:'smile'} ],
          lines:[
            { speaker:'', text:'1957年的冬天，桐庐九岭村。22岁的驻村干部石立华，在村口和一个放寒假回乡的师范生擦肩而过。', mono:true },
            { speaker:'', text:'第二天，他特意打听找到了她。一聊才知道，两个人都爱看书。', mono:true },
            { speaker:'张梅兰', text:'他枕头底下，《收获》《东海》《人民文学》《萌芽》都有。我当时就有一个好感：这个人很爱学习，也不简单。' },
            { speaker:'', text:'短暂相处后，两人回到各自的岗位。书信，成了唯一的联系。每周一封，雷打不动。', mono:true },
            { speaker:'', text:'他爱写诗。每封信里，他都会为她写几句。', mono:true },
            { speaker:'石立华', text:'春天的景色的确诱人，特别是你诗里描写的富春江，更诱惑人心。' },
            { speaker:'张梅兰', text:'你的信，我都留着。心里的话，只有两个人知道。' },
            { speaker:'', text:'那些信，她到现在还留着，厚厚一摞，用一根红绸带扎着。', mono:true }
          ],
          lines2:[
            { speaker:'', text:'有人问张梅兰，爱情保鲜的秘诀是什么？', mono:true },
            { speaker:'张梅兰', text:'喜欢就是秘诀。因为喜欢，每一天都是新鲜的，每一天都很甜蜜。' },
            { speaker:'', text:'2024年，92岁的石立华摔伤住院。90岁的张梅兰每天去医院，风雨无阻。', mono:true, bg:'hospital' },
            { speaker:'', text:'家人劝她休息，她只回一句：“看不到他，我不放心。”', mono:true },
            { speaker:'', text:'手术后还在昏迷中的他，嘴里一直喊着她的名字——张梅兰。', mono:true }
          ],
          choice: {
            prompt:'（90岁，她每天去医院）',
            options:[
              { text:'家人劝她歇歇，她摇摇头', tag:'A', result:[
                { speaker:'张梅兰', text:'看不到他，我不放心。' },
                { speaker:'', text:'护士劝不住，就每天在病房门口，替她留一把椅子。', mono:true }
              ] },
              { text:'把当年的信，念给他听', tag:'B', result:[
                { speaker:'', text:'她把他当年写的信，一封一封念给他听。念到“富春江”三个字，他紧闭的眼睛，动了动。', mono:true }
              ] }
            ]
          },
          endCard:'从前慢，一生只够爱一个人。他把她的名字，一笔一划写进了生命里。'
        }
      ],
      transition: { narration:'有些爱，写在纸上。而有些爱，写在没有血缘的父子之间。' }
    },

    /* ===== 第三章：你为我洗衣，我为你养老 ===== */
    {
      id:3, title:'你为我洗衣，我为你养老', mood:'real', bgm:'real',
      scenes: [
        {
          bg:'village', sfx:'wind', parallax:true,
          actors:[ {char:'ji_guanbing', side:'left', expr:'calm'}, {char:'dong_deguo', side:'right', far:true, expr:'calm'} ],
          lines:[
            { speaker:'', text:'1984年，18岁的吉官兵徒步走到集镇，只想找个落脚的地方。', mono:true },
            { speaker:'', text:'收留他的，是独居的聋哑老人董德贵。老人不会说话，却把热饭热菜端上桌，把他当儿子待。', mono:true },
            { speaker:'', text:'有时他回家晚了，老人非要等他回来，才肯去睡。', mono:true },
            { speaker:'吉官兵', text:'他为我洗衣做饭，我为他养老送终。', bg:'kitchen' },
            { speaker:'', text:'这一句承诺，他守了三十七年。', mono:true },
            { speaker:'', text:'三年前，老人患上了老年痴呆，每天早晚要喂两次药。', mono:true },
            { speaker:'', text:'他怕老人走丢，做了个挂牌，写上自己的电话，挂在老人裤腰上。', mono:true },
            { speaker:'', text:'那挂牌他缝了又缝，边角被老人的手磨得发亮。', mono:true },
            { speaker:'吉官兵', text:'他没有儿子。我就是他儿子。' },
            { speaker:'', text:'女儿耳濡目染。2012年老人摔伤下了病危通知，女儿斩钉截铁：“哪怕是送到武汉、北京，也要治好爷爷。”', mono:true }
          ],
          endCard:'爱不只是血脉相连。有些父子，是岁月一点点认下的。'
        }
      ],
      transition: { narration:'有些父子，没有血缘，却有比血缘更深的情。而有些爱，是用一把凿子，在悬崖上凿出来的。' }
    },

    /* ===== 第四章：爱情天梯 ===== */
    {
      id:4, title:'爱情天梯', mood:'obsession', bgm:'obsession',
      scenes: [
        {
          bg:'village', sfx:'rain', parallax:true,
          actors:[ {char:'xu_young', side:'left', expr:'sad'}, {char:'liu_young', side:'right', expr:'calm'} ],
          lines:[
            { speaker:'', text:'他6岁那年，磕断了门牙。山里有个习俗：让新娘子的手在嘴里摸一下，新牙就会长出来。', mono:true },
            { speaker:'', text:'16岁的徐朝清，成了别人的新娘。他站在轿子前，任她温暖的手在嘴里轻轻一摸。', mono:true },
            { speaker:'', text:'从此，不管谁问他长大要娶什么样的媳妇，他总是认真地说：“就想要徐姑姑那样的人儿。”', mono:true },
            { speaker:'', text:'她26岁守了寡，独自拉扯四个孩子。她编草鞋卖，一双才五分钱，连三分钱的盐都买不起。', mono:true },
            { speaker:'', text:'有一回她背着小儿子去河边打水，脚下一滑，母子俩栽进河里。是他路过，跳下去把人救了上来。', mono:true },
            { speaker:'村民', text:'你个后生，找什么样的姑娘不好，偏找个带四个娃的寡妇？', emotion:'angry' },
            { speaker:'刘国江', text:'她是我认定的人。我不怕人说。', emotion:'firm' },
            { speaker:'刘国江', text:'跟我走，上山。没人找得到我们。' },
            { speaker:'徐朝清', text:'我比你大十岁。' },
            { speaker:'刘国江', text:'我不在乎。' }
          ],
          choice: {
            prompt:'（私奔前夜，她犹豫了）',
            options:[
              { text:'怕连累他，想悄悄离开', tag:'A', result:[
                { speaker:'徐朝清', text:'你还年轻，别把一辈子耗在我身上。', emotion:'sad' },
                { speaker:'刘国江', text:'没有你，这一辈子才白过了。' },
                { speaker:'', text:'天没亮，他背起最小的孩子，拉着她，走进了海拔一千五百米的深山老林。', mono:true, bg:'forest' }
              ] },
              { text:'点头，跟他上山', tag:'B', result:[
                { speaker:'徐朝清', text:'好。我跟你走。' },
                { speaker:'', text:'第二天，村里再也没人见过他们。', mono:true },
                { speaker:'', text:'山高林密，从此多了一盏灯，多了一个家。', mono:true, bg:'forest' }
              ] }
            ]
          },
          endCard:''
        },
        {
          bg:'staircase', sfx:'wind', parallax:true, semi3d:'staircase',
          actors:[],
          lines:[
            { speaker:'', text:'山太高，路太险。她每次下山，他都提心吊胆。', mono:true },
            { speaker:'', text:'从搬上山的那天起，他就开始在山崖间凿石阶。一凿，就是半个世纪。', mono:true },
            { speaker:'', text:'50年，铁钎凿烂了二十多把。他一手一手，凿出了6208级台阶。', mono:true },
            { speaker:'', text:'每一级台阶都不长青苔——因为每逢下雨之后，他都会用手，把台阶一级一级擦干，怕她滑。', mono:true }
          ],
          endCard:''
        },
        {
          bg:'summit', sfx:'wind', parallax:true,
          actors:[ {char:'xu_old', side:'left', expr:'calm'}, {char:'liu_old', side:'right', expr:'smile'} ],
          lines:[
            { speaker:'徐朝清', text:'小伙子，你凿了多少级？' },
            { speaker:'刘国江', text:'六千多吧。没数过。' },
            { speaker:'徐朝清', text:'你凿了一辈子。' },
            { speaker:'刘国江', text:'值得。你每走一级，我就觉得，我把你接住了。' },
            { speaker:'徐朝清', text:'他凿了一辈子，也守了我一辈子。', emotion:'inner' }
          ],
          endCard:'他没说过一句“我爱你”。但那6208级台阶，每一级都是。'
        }
      ],
      transition: { narration:'有些爱，是用一辈子凿出来的。而有些爱，是替你把看不见的世界，讲给你听。' }
    },

    /* ===== 第五章：你是我的眼睛 ===== */
    {
      id:5, title:'你是我的眼睛', mood:'hope', bgm:'hope',
      scenes: [
        {
          bg:'hospital', sfx:'monitor', parallax:true,
          actors:[ {char:'zhang_xiying', side:'left', expr:'calm'}, {char:'li_juxin', side:'right', expr:'calm'} ],
          lines:[
            { speaker:'', text:'2013年，一场突如其来的眼疾，慢慢吞噬了她眼前的光。', mono:true },
            { speaker:'', text:'为了治病，他从青岛到北京，花了四十多万，搭上全部家底，还四处举债。最后，她的眼睛彻底失去了光感。', mono:true },
            { speaker:'', text:'得知消息时，正值年关。一家人包着饺子，谁都没说话。他默默落了泪。', mono:true },
            { speaker:'李居鑫', text:'不管走到哪，我都带着你。咱俩一辈子不分开。' },
            { speaker:'', text:'为了让她适应，家里物品的位置，从此再也没动过。', mono:true },
            { speaker:'', text:'她开始学着做饭。从频繁被烫伤、用错食材，到后来能井井有条地切菜、炒菜，甚至包饺子。', mono:true },
            { speaker:'李居鑫', text:'她第一次把饺子端上桌，一个都没破。我夹起一个，眼泪差点掉进碗里。' }
          ],
          lines2:[
            { speaker:'李居鑫', text:'她心里的苦，比我多十倍百倍。我能做的，就是陪着她，护着她，多给她打气。' },
            { speaker:'', text:'2020年，日子渐渐稳定。他做了一个决定——加入蓝天救援队。', mono:true },
            { speaker:'李居鑫', text:'当初最绝望的时候，是陌生人拉了我们一把。现在，轮到我拉别人了。' },
            { speaker:'', text:'闲暇时，他会牵着她的手去公园散步，给她描绘花开的模样。', mono:true, bg:'park' },
            { speaker:'', text:'“无论走到哪，我都是你的眼睛。”', mono:true }
          ],
          choice: {
            prompt:'（他决定加入蓝天救援队）',
            options:[
              { text:'支持他，说“去吧”', tag:'A', result:[
                { speaker:'张锡英', text:'去吧。当初别人拉了我们，现在该我们拉别人了。' },
                { speaker:'李居鑫', text:'有你在家，我在外面再累，心里也踏实。' }
              ] },
              { text:'担心他，叮嘱平安', tag:'B', result:[
                { speaker:'张锡英', text:'救人归救人，你要平平安安回来。' },
                { speaker:'李居鑫', text:'放心。我这条命，还要留着给你当眼睛。' }
              ] }
            ]
          },
          endCard:'我看不见你，但你是我的眼睛。这双眼睛，现在也要去看别人。'
        }
      ],
      transition: { narration:'有些爱，是替你看世界。而有些爱，是明知道日子难，也愿意一起过。' }
    },

    /* ===== 第六章：千里之外，我来娶你 ===== */
    {
      id:6, title:'千里之外，我来娶你', mood:'reunion', bgm:'reunion',
      scenes: [
        {
          bg:'livingroom', sfx:'none', parallax:false,
          actors:[ {char:'li_cuihua', side:'left', expr:'calm'}, {char:'wang_cong', side:'right', expr:'calm'} ],
          lines:[
            { speaker:'', text:'十六年前，定陶吴河村的王聪，刚满五十五岁。妻子走了三年，他独自守着空荡荡的老屋。', mono:true },
            { speaker:'', text:'儿女劝他找个人作伴。他学着上网，在屏幕那头，认识了一个网名叫“可怜女人”的网友。', mono:true },
            { speaker:'', text:'她是贵州长顺县的李翠花。早年丧夫，独自拉扯一儿一女。她做过宫颈癌手术，总怕自己哪天就走了。', mono:true },
            { speaker:'王聪', text:'妹子，咱俩都是苦命人，不妨在一起过吧。' },
            { speaker:'李翠花', text:'哥呀，不行。我做过手术，不知哪天就走了，不能连累你。' },
            { speaker:'王聪', text:'没事的妹子，我不怕。能照顾你一天，我就好好疼你一天。' }
          ],
          lines2:[
            { speaker:'', text:'聊天一年后，他收拾简单的行囊，从菏泽登上火车，几经转车，走进了贵州那个偏僻的小山村。', mono:true, bg:'village' },
            { speaker:'', text:'那张菏泽到贵州的火车票，他一直揣在怀里，票根都磨得起毛了。', mono:true },
            { speaker:'', text:'这是他们第一次见面。没有陌生，没有隔阂。他牵着她的手，把她娶回了吴河村。', mono:true }
          ],
          choice: {
            prompt:'（火车到站，他第一次见到她）',
            options:[
              { text:'走过去，牵起她的手', tag:'A', result:[
                { speaker:'王聪', text:'我来了。往后，我照顾你。' },
                { speaker:'李翠花', text:'哥……你真来了。' }
              ] },
              { text:'先递上那袋家乡的花生', tag:'B', result:[
                { speaker:'王聪', text:'家里没啥值钱的，就带了这个。' },
                { speaker:'李翠花', text:'人来了，比什么都好。' }
              ] }
            ]
          },
          endCard:'爱不是等一个没有病痛的人。而是明知道日子难，也愿意一起过。'
        }
      ],
      transition: { narration:'有些爱，是千里奔赴。而有些爱，是两个在风雨里长大的孩子，在山里互相取暖。' }
    },

    /* ===== 第七章：大山里的婚礼 ===== */
    {
      id:7, title:'大山里的婚礼', mood:'complete', bgm:'complete',
      scenes: [
        {
          bg:'village', sfx:'wind', parallax:true,
          actors:[ {char:'lin_xiao', side:'left', expr:'smile'}, {char:'chen_mo', side:'right', expr:'calm'} ],
          lines:[
            { speaker:'', text:'两个都是孤儿。她十七岁失去最后一位亲人，靠着救助和好心人的资助，读完了师范。', mono:true },
            { speaker:'', text:'毕业填志愿时，她没选家乡的县城，反而勾了最偏远的山区村小。', mono:true },
            { speaker:'', text:'他比她早到两年。父母在他十岁时意外离世，是村里的老人凑钱供他读书。', mono:true },
            { speaker:'', text:'村小只有三间教室，四个年级挤在一起。早上五点半，两人轮流起来烧锅炉，给孩子们烧热水。', mono:true, bg:'classroom' },
            { speaker:'', text:'不是没人劝他们离开。只是每次看到孩子们拉衣角问“老师你们会不会走”，就都留下了。', mono:true },
            { speaker:'陈默', text:'我把攒了半年的工资给你。想给孩子们换新课桌。' },
            { speaker:'林晓', text:'……好。' },
            { speaker:'', text:'新课桌到的那天，孩子们摸了一遍又一遍，把脸贴在桌面上，凉凉的，却很新。', mono:true }
          ],
          lines2:[
            { speaker:'', text:'婚礼办在村小的操场上。孩子们用彩纸折了花，贴在教室墙上。', mono:true, bg:'wedding' },
            { speaker:'', text:'校长当证婚人，念了一段最朴素的祝词。', mono:true },
            { speaker:'', text:'没有彩礼，没有豪车，连双方的亲人都不在场。可她穿着绣着凤凰的红嫁衣，笑得比谁都灿烂。', mono:true }
          ],
          choice: {
            prompt:'（孩子们拉着衣角问她）',
            options:[
              { text:'蹲下来，替他们擦擦脸', tag:'A', result:[
                { speaker:'林晓', text:'老师不走。老师就在这里，看着你们长大。' },
                { speaker:'', text:'孩子们围过来，把折的彩纸花，一朵一朵别在她衣襟上。', mono:true }
              ] },
              { text:'指指教室，说这里就是家', tag:'B', result:[
                { speaker:'陈默', text:'对。这里就是我们的家，也是你们的家。' },
                { speaker:'', text:'窗外的风，把墙上的彩纸花吹得沙沙响。', mono:true }
              ] }
            ]
          },
          endCard:'两个在风雨里长大的孩子，在大山里有了自己的家，也守住了对孩子们的承诺。'
        }
      ],
      transition: { narration:'有些爱，是两个孤独的人互相照亮。而有些爱，来自一个素不相识的陌生人。' }
    },

    /* ===== 第八章：我是他的脑，他是我的脚 ===== */
    {
      id:8, title:'我是他的脑，他是我的脚', mood:'real', bgm:'real',
      scenes: [
        {
          bg:'citynight', sfx:'city', parallax:true,
          actors:[ {char:'ke_meie', side:'left', expr:'tender'}, {char:'huang_daqing', side:'right', far:true, expr:'smile'} ],
          lines:[
            { speaker:'', text:'浙江舟山，定海的老街，海风一年到头都是咸的。72岁的柯美娥坐在门口，看84岁的丈夫黄达庆推着一把旧轮椅，从巷子那头慢慢走来。', mono:true },
            { speaker:'', text:'44年前，她28岁，他40岁，经人介绍认识。第一次见面，他话不多，只是认真地看着她。', mono:true },
            { speaker:'', text:'介绍人早就说过：她3岁那年患了小儿麻痹症，落下脚上的残疾。他听了，只是摆摆手。', mono:true },
            { speaker:'黄达庆', text:'只要人好就好。脚不方便，不影响过日子。' },
            { speaker:'柯美娥', text:'我心里明白，自己这样的条件，选择本就不多。心想：赌一把吧。', emotion:'inner' },
            { speaker:'', text:'家里人都反对，说他脾气急，怕她嫁过去受委屈。她偏不听。', mono:true },
            { speaker:'柯美娥', text:'多相处也没什么好相处的。我就看中他真诚、踏实。' }
          ],
          choice: {
            prompt:'（成婚那天，邻里议论纷纷）',
            options:[
              { text:'当着众人说：这日子我们自己过', tag:'A', result:[
                { speaker:'柯美娥', text:'这日子，是我们自己的。好不好，我们心里有数。' },
                { speaker:'黄达庆', text:'对。别人说什么，都不作数。' }
              ] },
              { text:'什么都不说，把手放进他掌心', tag:'B', result:[
                { speaker:'', text:'她没说什么，只是把手放进他的掌心。他的手很粗，却很稳。', mono:true },
                { speaker:'黄达庆', text:'走，回家。' }
              ] }
            ]
          },
          endCard:''
        },
        {
          bg:'room', sfx:'none', parallax:false,
          actors:[ {char:'huang_daqing', side:'left', expr:'smile'}, {char:'ke_meie', side:'right', far:true, expr:'tender'} ],
          lines:[
            { speaker:'', text:'刚结婚那会儿，他们住在卫海路一间旧土地庙改的房子里，连卫生设备都没有。他每天天不亮就起来，出去倒马桶。', mono:true },
            { speaker:'', text:'他白天在环卫所扫街，晚上回来，手里的活还是停不下来。扫地、拖地、洗洗擦擦。', mono:true },
            { speaker:'黄达庆', text:'你脚不方便，坐着歇歇就好。' },
            { speaker:'', text:'别人家都是女人缝被子。他家倒过来——他缝的针脚，比她还细密。', mono:true },
            { speaker:'柯美娥', text:'他说，我是他的脑，他是我的脚。', emotion:'tender' },
            { speaker:'', text:'她在露亭宾馆边上摆了个小摊。门板拆下来，就是摊位，卖些针头线脑和日用百货。', mono:true, bg:'market' },
            { speaker:'柯美娥', text:'那时候学徒工一个月才十六块，我摆摆摊，一个月能挣几十块。' },
            { speaker:'', text:'他下了班，就回来帮她收摊、理货。一个扫街，一个摆摊，日子虽清苦，却热气腾腾。', mono:true },
            { speaker:'', text:'1988年，他们搬进了顾家桥新村的新楼房，摆摊的日子才算告一段落。', mono:true }
          ],
          endCard:'爱不是谁照顾谁，而是“我是你的脑，你是我的脚”——两个人，把彼此的残缺，拼成了完整的一生。'
        }
      ],
      transition: { narration:'—— 8 个故事，8 种爱的模样。它们都不是编的，都来自真实的人间。' }
    }
  ],

  /* 终章：拼图完成 */
  finale: {
    narration: [
      '这8个故事，8种爱的模样——',
      '有一句“我扶你一下”开始的搭伙，',
      '有写了半个世纪的情书，',
      '有三十七年没有血缘的父子，',
      '有6208级用凿子凿出的台阶，',
      '有“我是你的眼睛”的相守，',
      '有千里之外的一句“我不怕”，',
      '有在大山里互相取暖的两个孤儿，',
      '还有海边老街上一句“我是他的脑，他是我的脚”。',
      '',
      '爱，从来不止一种形式。'
    ],
    second: [
      '爱没有标准答案。',
      '它可以是一句“我扶你一下”、一封信、',
      '一句承诺、一级台阶、',
      '一双眼睛、一张火车票、',
      '一场没有亲人在场的婚礼、',
      '一副“我是他的脑，他是我的脚”的轮椅。',
      '',
      '它们不惊天动地，',
      '却都是普通人用一生写下的，',
      '最动人的那个字。'
    ],
    thanks: [
      '谢谢每一个愿意相信爱的人。',
      '谢谢那些没说出口的善意，',
      '谢谢那些跨越千里的等待，',
      '谢谢那些没有血缘的牵挂，',
      '谢谢那些用一辈子证明的承诺。',
      '',
      '故事里的人，大多已经老去，',
      '有的已经离开了。',
      '但他们写下的那个字，会一直在。',
      '',
      '愿你的人生里，',
      '也能遇见属于你的那一种爱。',
      '',
      '——END——'
    ],
    /* 原型溯源与延伸观看（真实报道的具体出处链接） */
    links: [
      { title:'牡丹和阿宝 · 地铁站口', url:'https://www.thepaper.cn/newsDetail_forward_31046409', src:'澎湃新闻《从〈去爱这热气腾腾的人间〉中品读民警眼中的地铁故事》（书中第一个故事《阿宝和牡丹》）' },
      { title:'石立华和张梅兰 · 半世纪情书', url:'https://people.cctv.cn/2026/07/30/ARTIJYQLBOSNKM6enBUmnVtr260730.shtml', src:'央视网《石立华 张梅兰：我们的"情书"》' },
      { title:'吉官兵和董德贵 · 没有血缘的父子', url:'http://www.hbwmw.gov.cn/wmywtj/202107/t20210706_177218.shtml', src:'湖北文明网《宜昌小伙艰难时被好心房东收留 一句承诺坚守37年》' },
      { title:'刘国江和徐朝清 · 爱情天梯', url:'https://news.cnr.cn/native/city/201310/t20131028_513961116.shtml', src:'央广网《"中国十大经典爱情"真实故事〈爱情天梯〉首映重庆》' },
      { title:'李居鑫和张锡英 · 你是我的眼睛', url:'http://www.qlwb.com.cn/detail/26481263.html', src:'齐鲁晚报·齐鲁壹点《青岛故事丨"我是你的眼！"即墨丈夫十年守护失明妻子》' },
      { title:'王聪和李翠花 · 千里奔赴', url:'http://www.heze.cn/Classic%20beauty/2026-07/07/content_663680.html', src:'牡丹晚报·中国菏泽网《情线千里牵，烟火慰余生》' },
      { title:'林晓和陈默 · 大山里的婚礼', url:'https://www.toutiao.com/w/1858735097553932/', src:'头条号《山区支教6年，没敢告诉你们，其实我和我老公都是孤儿》' },
      { title:'黄达庆和柯美娥 · 我是他的脑，他是我的脚', url:'https://epaper.wifizs.cn/zswb/2025-09/10/content_9979445.html', src:'舟山晚报《舟山这对夫妻相濡以沫44年的幸福日常》' }
    ]
  },

  /* 隐藏彩蛋（面向公众的通用收尾） */
  egg: '这些故事，都来自真实的人间。\n写它们的人，或许正和你擦肩而过。\n愿你也能，遇见属于你的那一种爱。'
};

/* 背景图层注册：key -> AI 实拍图路径 */
const BG_IMAGES = {
  airport:     'assets/bg/airport.jpg',
  cafe:        'assets/bg/cafe.jpg',
  citynight:   'assets/bg/citynight.jpg',
  classroom:   'assets/bg/classroom.jpg',
  courtyard:   'assets/bg/courtyard.jpg',
  forest:      'assets/bg/forest.jpg',
  graveyard:   'assets/bg/graveyard.jpg',
  hospital:    'assets/bg/hospital.jpg',
  kitchen:     'assets/bg/kitchen.jpg',
  livingroom:  'assets/bg/livingroom.jpg',
  market:      'assets/bg/market.jpg',
  park:        'assets/bg/park.jpg',
  rainstreet:  'assets/bg/rainstreet.jpg',
  room:        'assets/bg/room.jpg',
  staircase:   'assets/bg/staircase.jpg',
  summit:      'assets/bg/summit.jpg',
  village:     'assets/bg/village.jpg',
  wedding:     'assets/bg/wedding.jpg'
};

/* UI 主视觉（七夕标题页等）：key -> 路径，构建时内联 */
const UI_IMAGES = {
  title: 'assets/ui/title.jpg'
};

/* 人物立绘（AI 生成透明 PNG，可选覆盖 charSVG）：char id -> 路径 */
const CHAR_IMAGES = {
  abao: 'assets/char/abao.png',
  chen_mo: 'assets/char/chen_mo.png',
  dong_deguo: 'assets/char/dong_deguo.png',
  huang_daqing: 'assets/char/huang_daqing.png',
  ji_guanbing: 'assets/char/ji_guanbing.png',
  ke_meie: 'assets/char/ke_meie.png',
  li_cuihua: 'assets/char/li_cuihua.png',
  li_juxin: 'assets/char/li_juxin.png',
  lin_xiao: 'assets/char/lin_xiao.png',
  liu_old: 'assets/char/liu_old.png',
  liu_young: 'assets/char/liu_young.png',
  mudan: 'assets/char/mudan.png',
  shi_lihua: 'assets/char/shi_lihua.png',
  wang_cong: 'assets/char/wang_cong.png',
  xu_old: 'assets/char/xu_old.png',
  xu_young: 'assets/char/xu_young.png',
  zhang_meilan: 'assets/char/zhang_meilan.png',
  zhang_xiying: 'assets/char/zhang_xiying.png',
};

/* 人物表情变体与 Q 版：key -> 路径（engine 按 <char>_<expr> 自动优先使用） */
const CHAR_EXPR_IMAGES = {
  abao_happy: 'assets/char/abao_happy.png',
  abao_smile: 'assets/char/abao_smile.png',
  abao_sad: 'assets/char/abao_sad.png',
  abao_shy: 'assets/char/abao_shy.png',
  abao_angry: 'assets/char/abao_angry.png',
  q_abao: 'assets/char/q_abao.png',
  q_mudan: 'assets/char/q_mudan.png',
  q_liu_young: 'assets/char/q_liu_young.png',
  q_xu_young: 'assets/char/q_xu_young.png',
  q_li_juxin: 'assets/char/q_li_juxin.png',
  q_zhang_xiying: 'assets/char/q_zhang_xiying.png',
  q_lin_xiao: 'assets/char/q_lin_xiao.png',
  q_chen_mo: 'assets/char/q_chen_mo.png',
};

/* Q 版画廊（介绍页展示）：{ img, name } */
const Q_GALLERY = [
  { img: 'q_abao', name: '阿宝' },
  { img: 'q_mudan', name: '牡丹' },
  { img: 'q_liu_young', name: '刘国江' },
  { img: 'q_xu_young', name: '徐朝清' },
  { img: 'q_li_juxin', name: '李居鑫' },
  { img: 'q_zhang_xiying', name: '张锡英' },
  { img: 'q_lin_xiao', name: '林晓' },
  { img: 'q_chen_mo', name: '陈默' }
];
