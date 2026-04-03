const analytics = require('../../utils/analytics');
const { createShareHandlers, enablePageShareMenu } = require('../../utils/page-share');

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const TRAILING_ORIGINAL_RE = /(\s|\u3000)*\u539f\u56fe\s*$/;
const WEIBO_MEDIA_SUFFIX_RE = /(\s|\u3000)*[\u4e00-\u9fa5A-Za-z0-9_]{1,30}\u7684\u5fae\u535a(?:\u89c6\u9891|\u76f4\u64ad)(\s|\u3000)*/g;
const GROUP_IMAGES_HINT_RE = /(?:\s|\u3000)*\[\u7ec4\u56fe\u5171\d+\u5f20\](?:\s|\u3000)*/g;
const TOUTIAO_POST_RE = /(\u5934\u6761\u6587\u7ae0|\u4eca\u65e5\u5934\u6761|weibo\.com\/ttarticle|\/ttarticle\/)/i;
const LINK_LABEL_RE = /(\u5fae\u535a\u539f\u6587|\u67e5\u770b\u8be6\u60c5)/g;
const LIURUN_APP = {
  appId: 'wx34901ad030911fc6',
  path: 'pages-community/pages/home/index?appId=apphKIqvnYG9370&communityId=c_6142e4a53faeb_xQC3MEX54398'
};

const shareHandlers = createShareHandlers({
  title: '\u5218\u6da6\u670b\u53cb\u5708',
  path: '/pages/timeline/timeline',
  favoritesTitle: '\u5218\u6da6\u670b\u53cb\u5708',
  favoritesDescription: '\u67e5\u770b\u5218\u6da6\u670b\u53cb\u5708\u5185\u5bb9\u4e0e\u5e74\u4e2d\u5927\u8bfe\u5165\u53e3'
});

/*
function buildMockPosts() {
  const authorName = '刘润';
  const authorAvatar = '/assets/avatars/liurun.jpg';
  return [
    {
      _id: "seed-2016",
      createdAt: new Date(2016, 0, 1).getTime(),
      content: "娑撯偓閸﹂缚绻?00楠炵繝绠ｆ稊鍛畱閽冨嫯鐨ㄩ妴淇搉閹厖绗夐弰搴ｆ閻ㄥ嫭妞傞崐娆欑礉閹存垳绱版潻婊咁瀲闂傤噣顣介敍灞藉箵婢堆嗗殰閻掑爼鍣烽幍鍓х摕濡楀牄鈧繐n2016楠炶揪绱濋幋鎴濈敨閻偓娑撯偓缂囥倓绱掓稉姘啀閺夈儱鍩岄崝鐘冲鐢洘鍨愰弬顖樷偓淇搉1835楠炶揪绱?6瀹€浣烘畱鏉堟儳鐨甸弬鍥ㄦ降鏉╁洩绻栭柌宀嬬礉閸氬孩娼甸崘娆庣瑓閳ユ粎澧跨粩鐐层亯閹封晪绱濋柅鍌濃偓鍛晸鐎涙ǚ鈧縿鈧繐n閹存垳婊戞潻娆掔閹啿浠涢惃鍕皑瀵板牏鐣濋崡鏇窗娴犲海鏁撻悧鈺勭箻閸栨牜娈戦柅鏄忕帆闁插矉绱濇担鎾村亐閸熷棔绗熸潻娑樺閻ㄥ嫮鍤庣槐顫偓淇搉閸掓稒鏌婇崓蹇曠崐閸欐﹫绱濋梾蹇旀簚閵嗕焦妫ゆ惔蹇ョ幢\n閻喐顒滈崘鍐茬暰閺傜懓鎮滈惃鍕剁礉閺勵垶鈧瀚ㄩ垾鏂衡偓鏂跨閸﹁櫣娈戦柅澶嬪閿涘苯鎷扮紒鍕矏閸愬懘鍎撮惃鍕偓澶嬪閵嗕繐n閹碘偓娴犮儻绱伴崚娑欐煀闁插秷顩﹂敍灞肩稻濮ｆ柨鍨遍弬鐗堟纯闁插秷顩﹂惃鍕剁礉閺勵垰顕崚娑欐煀閻ㄥ嫰鈧瀚ㄩ張鍝勫煑閵嗕繐n闊偂缍嬮崪灞界妇閻忕绱濋懛鍐茬毌娑撯偓娑擃亣顩﹂崷銊ㄧ熅娑撳鈧繐n鏉╂瑦顐奸敍灞惧灉娴狀兛琚辨稉顏堝厴閸︺劊鈧繐n\n閿涘牆鍨☉锕€婀潻娑樺瀹€娑楃瑐閿涘瞼绮版导浣风瑹鐎硅埖婀呴崣瀣╂粦鐠佽尪袙閸熷棔绗熸潻娑樺鐠侀缚顕崇粙瀣ㄢ偓鍌︾礆",
      images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-01.png", "cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-02.png", "cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-03.png", "cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-04.png", "cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-05.png"],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    },
    {
      _id: "seed-2017",
      createdAt: new Date(2017, 0, 1).getTime(),
      content: "娑撳秵妲搁張鈧鍝勶紟閿涘奔绡冩稉宥嗘Ц閺堚偓閼鳖亝妲戦敍宀冣偓灞炬Ц閺堚偓闁倸鎮庨惃鍕閼崇晫鏁撶€涙ǜ鈧繐n2016楠?閺堝牞绱濋幋鎴濇嫲娑撯偓娴滄稒澶嶉張娑滅箻閸栨牜娈戞导浣风瑹鐎硅翰鈧礁鍨辨稉姘斥偓鍜冪礉妞嬬偠绉洪崡濠侀嚋閸︽壆鎮嗛惂璁崇瑐閳ユ粏绻橀崠鏍х煗閳ユ繐绱濋幆鍐茬磿閺勫海娅ч崯鍡曠瑹鏉╂稑瀵查崪宀€鏁撻悧鈺勭箻閸栨牕鍙￠柅姘辨畱鎼存洖鐪伴柅鏄忕帆閵嗗倸娲栭崶钘夋倵閿涘本鍨滃鈧慨瀣纯婢舵艾鍨庢禍顐礉娑旂喐娲垮ǎ鍗炲棘娑撳簼绔存禍娑楃磼娑撴俺澹堥懟锔炬畱閳ユ粏绻橀崠鏍も偓婵勨偓淇搉娴ｅ棝娓剁憰浣界箻閸栨牜娈戦敍灞肩瑝濮濐澀绱掓稉姘啀閿涘奔绡冩稉宥嗩剾閹存垯鈧倹鐦℃稉顏冩眽闁姤妲搁懛顏勭箒閻ㄥ嚋EO閵嗗倿娼扮€电懓褰夐棃鈺傛娴狅綇绱濆鍫濐樋娴滃搫寮芥径宥夋６閹存垵鎮撴稉鈧稉顏堟６妫版﹫绱癨n閹存垶鈧孩鐗遍幍宥堝厴閹存劒璐熸稉鈧崣顏呭櫐瀵版せ鈧粎澧跨粩鐐层亯閹封斂鈧線鈧倽鈧懐鏁撶€涙ǚ鈧繄娈戞潏鎯х毜閺傚洭娉欓敍鐒卬娑撯偓娑擃亙閲滈崶鐐电摕娑斿鎮楅敍灞惧灉缁愪胶鍔ч張澶夐嚋瀵櫣鍎撻惃鍕姽閺堟冻绱癨n娑撶儤澧嶉張澶嬪閺堟稖绻橀崠鏍畱娴滅尨绱濆杞扮娑擃亜鐫樻禍搴㈠灉娴狀剝鍤滃杈╂畱閳ユ粏绻橀崠鏍х煗閳ユ縿鈧繐n閹碘偓娴犮儻绱濋幋鎴濆灡瀵よ桨绨￠妴灞藉灛濞懳茬柉绻橀崠鏍х煗閵嗗秲鈧繐n娴?閺?閺冦儱绱戞慨瀣畱1楠炶揪绱濋幋鎴滅窗閹镐胶鐢婚崚鍡曢煩閹存垹娈戠憴鍌氱檪閵嗕焦鈧繆鈧啫鎷扮憴鍌滃仯閿涘奔绡冩导姘晼闁插繑濡搁柇锝勭昂闂嗚埖鏆庨妴浣风秵閺佸牏娈戞禍銈嗙ウ闂嗗棔鑵戠挧閿嬫降閿涘苯鎷版径褍顔嶉弴纾嬵吇閻喎婀寸拋銊啈閵嗕椒绨伴崝銊ｂ偓浣风鞍閻╃鎯庨崣鎴幢娑旂喍绱版稉宥嗘焽闁偓鐠囧嘲鈧厧绶遍弫顑垮兊閻ㄥ嫪绗撴稉姘箙閸欏婊戦惂璇茬煗閿涘苯鎷版径褍顔嶆稉鈧挧宄板瀼绾惧鈧礁鍙￠崥宀冪箻閸栨牓鈧?,
      images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-06.jpeg"],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    },
    {
      _id: "seed-2018",
      createdAt: new Date(2018, 0, 1).getTime(),
      content: "2018楠炶揪绱濇潻娑樺瀹€娑欏弮閹便垽鏆辨径褌绨￠敍姘卞箛閸︺劌鍑＄紒蹇旀箒7000婢舵矮缍呭畝娑樺几閵嗗倸鐣犻弴鏉戝剼娑撯偓娑擃亖鈧粌鏅㈡稉姘箙閸欏婀€閳ユ績鈧柡鈧柨婀畝娑楃瑐鐠囨槒顫囬悙骞库偓浣戒喊閻滄媽钖勯妴浣烘箙鐠у嫭鏋￠妴浣镐粵鐡掑濞嶉崚鍡樼€介敍灞惧Ω閸掝偂姹夐惃鍕€戦幃鐕傜礉閸欐ɑ鍨氶懛顏勭箒閻ㄥ嫬鐔€閺堫剙濮涢妴?,
      images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-07.jpg"],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    },
    {
      _id: "seed-2019",
      createdAt: new Date(2019, 0, 1).getTime(),
      content: "鏉╂瑤琚遍獮杈剧礉鏉╂稑瀵插畝娑楃閻╂潙婀梹鍨亣閿涘奔绡冩稉鈧惄鏉戞躬閸欐ê绶遍弴绮光偓婊勬箒閻劉鈧縿鈧倽绉洪弶銉ㄧШ婢舵艾鐭濋崣瀣躬鏉╂瑩鍣烽崚鍡曢煩鐟欏倻鍋ｉ妴浣筋吙鐠佽櫣骞囩挒掳鈧焦鐭囧ǎ鈧挧鍕灐閵嗕礁浠涚搾瀣◢閸掑棙鐎介垾鏂衡偓鏃€濡搁崚顐℃眽閻ㄥ嫰銆戦幃鐕傜礉閸欐ɑ鍨氶懛顏勭箒閻ㄥ嫬鐔€閺堫剙濮涢妴鍌涘灉娴狀兛绔寸挧鐤箻閸栨牓鈧繐n閸掓壆骞囬崷顭掔礉閹存垳婊戝鑼病閺?0000婢舵矮缍呭畝娑欑毌閿涘奔绔寸挧宄板灡闁姳绨″鍫濐樋閸愬懎顔愰敍姝昻閹存垵婀畝娑楃瑐閸ョ偟鐡熸禍鍡曠瑐閻у彞閲滈妴?閸掑棝鎸撻崯鍡曠瑹闁匡箑娉妴宥囨畱閻喎鐤勯梻顕€顣介敍娑滅箷閺堝妲堢€规崘袙缁涙柣鈧礁鐭濆鎴犵翱閸楀簺鈧礁鐭濆鎴滅鞍閸斺晝鐡戦弽蹇曟窗閳ユ柡鈧棃浜ｇ憴浣烘埂鐎圭偛鏅㈡稉姘舵妫版﹫绱濇稉宥呮倱鐞涘奔绗熼惃鍕偓婵囧厒绾扮増鎸掗敍灞界埗鐢瓕鍏樼敮锔芥降娑撳秳绔撮弽椋庢畱鐟欏棜顫楅崪灞芥儙閸欐垯鈧?,
      images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-08.jpg"],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    },
    {
      _id: "seed-2020",
      createdAt: new Date(2020, 0, 1).getTime(),
      content: "閸掗绨?020楠炶揪绱濇潻娑樺瀹€娑樺嚒缂佸繑婀?6000婢舵矮缍呭畝娑欑毌娴滃棎鈧繐n鏉╂瑤绔撮獮杈剧礉閹存垳婊戦崷銊ョ煗娑撳﹣瀵岀憰浣镐粵娑撳娆㈡禍瀣剁窗\n1閿涘缍橀崣顖欎簰閸氭垶鍨滈幓鎰版６閸熷棔绗熺猾璇叉嫲閹存劙鏆辩猾濠氭６妫版﹫绱濋張澶嬫簚娴兼俺骞忓妤佸灉閻ㄥ嫬娲栫粵鏃撶幢\n2閿涘缍樻稊鐔峰讲娴犮儱婀潻娆撳櫡閸掑棔闊╅崪灞筋劅娑旂姴鎮撶€涳缚婊戦惃鍕灡娑撴氨绮℃灞芥嫲缁狅紕鎮婄紒蹇涚崣閿涘本褰侀崡鍥ф櫌娑撴俺顓婚惌銉幢\n3閿涘绻曢崣顖欎簰閸滃苯銇囩€硅泛鍙＄拠鑽ょ病閸忕鏅㈡稉姘姛缁稄绱濈€涳缚绡勯崜宥勬眽閻ㄥ嫭娅ら幈褝绱濇禍鎺旀祲閻╂垹娼遍敍灞介儕濮濄倛绻樺銉ｂ偓淇搉2020楠炲瓨鍨滈懛顏勭箒娑旂喎婀紒褏鐢荤€涳缚绡勯妴浣烘埛缂侇叀绶崙琛♀偓鏂衡偓鏂垮晸娴滃棎鈧﹤鏅㈡稉姘辩暆閸欏眰鈧鎷伴妴濠傛櫌娑撴碍绀婄€电喎濮忛妴瀣ㄢ偓淇搉娴ｅ棙娲块柌宥堫洣閻ㄥ嫸绱濋弰顖氭嫲瀹€娑樺几娴狀兛绔寸挧鍑ょ窗娑撯偓鐠х柉顓跨拋鐚寸礉娑撯偓鐠ц渹绨伴崝鈺嬬礉娑撯偓鐠х柉绻橀崠鏍モ偓?,
      images: [],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    },
    {
      _id: "seed-2021",
      createdAt: new Date(2021, 0, 1).getTime(),
      content: "2021楠炶揪绱濋幋鎴濅粵娴滃棎鈧矁绻橀崠鏍畱閸旀盯鍣鸿矾楠炴潙瀹冲鏃囶唹閵嗗秲鈧繐n瀵板牆顦垮ú鐐茬檪閿涘矁顕╃€圭偠鐦介敍灞肩瑝閺勵垱鍨滄稉鈧稉顏冩眽閸戭厾鈹栭幆鍐插毉閺夈儳娈戦妴鍌涙纯婢舵碍妞傞崐娆欑礉閺勵垰婀潻娑樺瀹€娑㈠櫡閿涘苯鎷板畝娑樺几娴狀兛绔寸挧鐤吙鐠佹亽鈧浇鎷烽梻顔衡偓浣戒含鐠佹亽鈧礁顦查惄姗堢礉娑撯偓閻愬湱鍋ｉ垾婊咃紙閳ユ繂鍤弶銉ф畱閵嗕繐n鐠嬨垼闃垮В蹇庣娴ｅ秴鐭濋崣瀣ㄢ偓鍌濈箖閸樻槒绻栨稉鈧獮杈剧礉楠炴儼鍋愭潻娑樺閵嗗倷绗呮稉鈧獮杈剧礉缂佈呯敾娑撯偓鐠ф灚鈧?,
      images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-09.png"],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    },
    {
      _id: "seed-2022",
      createdAt: new Date(2022, 0, 1).getTime(),
      content: "2022楠炶揪绱濋幋鎴滄粦閹跺鈧矁绻橀崠鏍х煗閵嗗秵鎯夌€硅泛鍩屾禍鍡涚畽閸﹀牆鐡欓妴淇搉閸樼喎娲滃鍫㈢暆閸楁洩绱扮粔浣哥厵鏉╂瑤琚遍獮鏉戙亣鐎规儼顔夋禍鍡楃发婢舵熬绱濇担鍡欐埂濮濓綁姣﹂惃鍕剁礉閺勵垱鍨氶張顑解偓鏂衡偓鏃€绁﹂柌蹇曨潌閺堝瀵查惃鍕灇閺堫兙鈧浇绻嶉拃銉ょ鞍閸斻劎娈戦幋鎰拱閵嗕礁鏅㈡稉姘閻ㄥ嫭鍨氶張顑锯偓鍌涙儔閸掍即绠欓崷鍫濈摍閸氬函绱濋幋鎴滄粦閼宠姤娲挎姗€顣堕妴浣规纯妞よ櫣鏅犻崷棰佺鞍閸旑煉绱濇稊鐔告纯婵傝棄婀撮幎濠傚敶鐎硅鐭囧ǎ鈧稉瀣降閵嗕繐n閸氬本妞傞敍灞界煗娑撳﹣绡冮張澶夌啊閺囨潙顦块悪顒€顔嶉崘鍛啇閿涘本鐦俊鍌樷偓濠傚灛濞戯箑绱戠亸浣藉綅閵嗗鈧倷绔存禍娑欏灉閺夈儰绗夐崣濠傚晸閹存劙鏆遍弬鍥╂畱閹繆鈧喛绱濈亸鍗炲帥閸︺劌鐭濇稉濠勬暏閺囩浜ら惃鍕煙瀵繐鍨庢禍顐㈠毉閺夈儻绱濋崪灞姐亣鐎规湹绔寸挧閿嬪ⅵ绾俱劊鈧?,
      images: [],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    },
    {
      _id: "seed-2023",
      createdAt: new Date(2023, 0, 1).getTime(),
      content: "2023楠炶揪绱濋幆宕囩暆閸楁洘鐪归幎銉ょ娑撳鈧矁绻橀崠鏍х煗閵嗗秲鈧繐n鐎瑰啯妲搁幋鎴滄粦閸烆垯绔撮惃鍕帛鐠愬湱銇炵紘銈忕礉娑旂喐妲搁幐浣虹敾缂佸繗鎯€娴?楠炴潙顦块惃鍕偓浣风瑹閸斅扳偓鍌氱煗娑撳﹥婀佹稉濠佺閸氬秴鐭濆鎴窗閺佹瑥鐓块妴浣风鞍閼辨梻缍夐妴浣稿灡娑撴俺鈧懌鈧浇浜撮崷杞版眽閳ワ腹鈧箑銇囩€硅埖鐦℃径鈺傚絹闂傤喓鈧椒姘﹀ù浣碘偓浣割劅娑旂姰鈧倹鍨滄稊鐔锋晼閸欘垵鍏樻径姘勾閸ョ偟鐡熸稉鈧禍娑㈡６妫版ǜ鈧倸娲滄稉鐑樺灉閼虫垝绮犳潻娆撳櫡閻鍩岄敍姘櫌娑撴矮绗橀悾灞藉煂鎼存洖婀崗鍐茬妇娴犫偓娑斿牄鈧礁娲堕幆鎴滅矆娑斿牃鈧柡鈧棁绻栨禍娑崇礉閺堚偓閸氬簼绡冩导姘綁閹存劖鍨滈獮鏉戝濠曟棁顔夌憰浣告礀缁涙梻娈戦梻顕€顣介妴淇搉鏉╂瑤绔撮獮杈剧礉瀹€娑楃瑐娑旂喎顦挎禍鍡曡⒈缁粯鏌婇崘鍛啇閿涙瓡n閵嗗﹤鍨☉锕侇嚢娑旓缚绱伴妴瀣畱閻╁瓨鎸遍崶鐐存杹閿涙稐浜掗崣濠冨赴缁便垹鍨遍弬鎵畱閵嗘劗鍤庢稉濠傛妇濡楀奔绱伴妴鎴濆瀻娴滎偁鈧繐n鐠嬨垼闃垮В蹇庣娴ｅ秴鐭濋崣瀣ㄢ偓鍌氱发婢舵碍绀婄€电噦绱濋惇鐔烘畱閺勵垱鍨滄禒顑跨鐠у皝鈧粎锛堥垾婵嗗毉閺夈儳娈戦妴鍌滄埛缂侇厼鑻熼懖鈺勭箻閸栨牓鈧?,
      images: [],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    },
    {
      _id: "seed-2024",
      createdAt: new Date(2024, 0, 1).getTime(),
      content: "2024楠炶揪绱濋幋鎴濅粵娴滃棔绔存稉顏堝櫢鐟曚礁鍠呯€规熬绱板В蹇撱亯閺囧瓨鏌婇妴灞藉灛濞戯附妫╃拠淇扁偓宥冣偓淇搉閹跺﹥鍨滈張鈧弬鎵畱閸熷棔绗熷ú鐐茬檪閸滃本鈧繆鈧喛绱濈粭顑跨閺冨爼妫块崘娆庣瑓閺夈儻绱濋崗鍫濆絺閸掓媽绻橀崠鏍х煗闁插矉绱濋崪灞界煗閸欏婊戞稉鈧挧鐤吙鐠佹亽鈧椒绔寸挧閿嬬墡閸戝棎鈧椒绔寸挧鐤箻閸栨牓鈧倸褰夐崠鏍с亰韫囶偂绨￠敍灞惧灉娑旂喐鈧洝绐℃稉宥勭瑐閿涘本澧嶆禒銉ュ涧閼崇晫鏁ら垾婊勭槨婢垛斁鈧繂顕幎妞烩偓婊€绗夌涵顔肩暰閳ユ縿鈧繐n閻滄澘婀敍宀冪箻閸栨牕鐭濆鑼病閺?5000婢舵矮缍呭畝娑樺几閵嗕繐n閹扮喐浠奸崥宀冾攽閵?,
      images: [],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    },
    {
      _id: "seed-2025",
      createdAt: new Date(2025, 0, 1).getTime(),
      content: "2025楠炶揪绱濋幆瀹狀吇閻喕顕╂稉鈧崣銉窗鏉╂稑瀵插畝娑滅箷閸︻煉绱濋懓灞肩瑬鐡掑﹥娼电搾濠冨ⅰ鐎圭偘绨￠妴淇搉閹存垳婊戝鑼病濞屽绌╂禍?00婢舵俺濡崯鍡曠瑹閺冦儴顕抽妴?700婢舵俺濡梻顔剧摕閵?50婢舵俺濡拠璁冲姛娴兼艾娲栭弨淇扁偓?00婢舵俺濡妴濠呯箻閸栨牞鈧懌鈧鈧﹪妫堕柆鎾冲弿閻炲啨鈧鐡戦惄瀛樻尡閸ョ偞鏂侀妴鍌濈箹娴滄稐绗夐弰顖欒礋娴滃棌鈧粎鍎归梻鍏夆偓婵撶礉閺勵垯璐熸禍鍡樺Ω闂傤噣顣芥稉鈧弶鈩冩蒋閹櫕绔诲Δ姘モ偓淇搉瀹€娑楃瑐閻滄澘婀張?5000婢舵艾鎮曞畝娑樺几閵嗗倹鐦℃径鈺傚絹闂傤喓鈧礁鍨庢禍顐犫偓浣风鞍閸斺斂鈧倸绶㈡径姘鐎电噦绱濋崗璺虹杽闁姤妲哥悮顐＄稑娴狀剛娈戦梻顕€顣介柅鐓庡毉閺夈儳娈戦妴淇搉娑旂喕闃跨拫銏″灉娴狀剛娈戠亸蹇撶瑎婵″厜鈧柡鈧梹鐦℃径鈺傚Ω閺冦儴顕抽崙鍡樻閹恒劑鈧礁鍤崢姹団偓鍌濋樋鐠嬨垹鑻熼懖鈺冩畱娴ｇ姳婊戦妴鍌滄埛缂侇厺绔寸挧鐤箻閸栨牓鈧?,
      images: [],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    },
    {
      _id: "seed-2026",
      createdAt: new Date(2026, 0, 1).getTime(),
      content: "2026楠?閺堝牞绱?0楠炵繝绠ｉ崥搴礉閹存垼顩﹂崘宥呮礀娑撯偓濞嗏€冲閹峰绗楅幋鍫熸焿缂囥倕鐭濋妴淇搉閼颁礁鐤勭拠杈剧礉婵″倹鐏夊▽鈩冩箒闁絽楠囧畝娑崇礉鐏忓彉绗夋导姘箒娴犲﹤銇夐惃鍕┾偓宀冪箻閸栨牕鐭濋妴宥冣偓淇搉瑜版挸鍕鹃崷銊╁亝闁插矉绱濋幋鎴狀儑娑撯偓濞嗏剝濡搁垾婊嗙箻閸栨牑鈧繆绻栨禒鏈电皑閿涘奔绮犻悽鐔哄⒖鐎涳箑鐢崶鐐插煂閸熷棔绗熼崪灞奸嚋娴滅儤鍨氶梹鍖＄窗閻滎垰顣ㄩ崷銊ュ綁閿涘苯鏁稉鈧崣顖炴浆閻ㄥ嫸绱濋弰顖涘瘮缂侇叀绻橀崠鏍モ偓淇搉10楠炵绻冮崢浼欑礉閹存垶娲块弰搴ｆ娑撯偓娴犳湹绨ㄩ敍姘崇箻閸栨牔绗夐弰顖椻偓婊勬纯瀵　鈧繐绱濋懓灞炬Ц閳ユ粍娲块柅鍌氭値閳ユ紥n閹碘偓娴犮儴绻栧▎锟犲櫢鏉╂棑绱濋幋鎴滅瑝閺併垼顕╃憰浣稿箵閹靛彞绮堟稊鍫氣偓婊呯摕濡楀牃鈧縿鈧倹娲挎径姘Ц閹啿娲栭崚鎷屾崳閻愮櫢绱濋柌宥嗘煀閺嶁€冲櫙閼奉亜绻侀敍灞界敨閻偓閺傛壆娈戞０鍡樺亐閿涘苯绱戦崥顖涙煀娑撯偓鏉烆喚娈戦幒銏㈠偍閵嗕繐n閸旂姵濯虹敮鏇熷瀽閺傤垳鍏㈠畝娑氭畱閺堝寮搁崷?閺?3閺冦儱绱戞慨瀣纯閺傚府绱濋弫顒冾嚞閺堢喎绶熼妴?,
      images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-10.png"],
      authorName,
      authorAvatar,
      likes: [],
      comments: []
    }
  ];
}
*/

function buildMockPosts() {
  const authorName = '刘润';
  const authorAvatar = '/assets/avatars/liurun.jpg';
  const seeds = [
    {
      year: 2016,
      content: '朋友圈历史内容加载失败，当前显示 2016 年本地占位数据。',
      images: [
        'cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-01.png',
        'cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-02.png',
        'cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-03.png',
        'cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-04.png',
        'cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-05.png'
      ]
    },
    {
      year: 2017,
      content: '朋友圈历史内容加载失败，当前显示 2017 年本地占位数据。',
      images: ['cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-06.jpeg']
    },
    {
      year: 2018,
      content: '朋友圈历史内容加载失败，当前显示 2018 年本地占位数据。',
      images: ['cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-07.jpg']
    },
    {
      year: 2019,
      content: '朋友圈历史内容加载失败，当前显示 2019 年本地占位数据。',
      images: ['cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-08.jpg']
    },
    {
      year: 2020,
      content: '朋友圈历史内容加载失败，当前显示 2020 年本地占位数据。',
      images: []
    },
    {
      year: 2021,
      content: '朋友圈历史内容加载失败，当前显示 2021 年本地占位数据。',
      images: ['cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-09.png']
    },
    {
      year: 2022,
      content: '朋友圈历史内容加载失败，当前显示 2022 年本地占位数据。',
      images: []
    },
    {
      year: 2023,
      content: '朋友圈历史内容加载失败，当前显示 2023 年本地占位数据。',
      images: []
    },
    {
      year: 2024,
      content: '朋友圈历史内容加载失败，当前显示 2024 年本地占位数据。',
      images: []
    },
    {
      year: 2025,
      content: '朋友圈历史内容加载失败，当前显示 2025 年本地占位数据。',
      images: []
    },
    {
      year: 2026,
      content: '朋友圈历史内容加载失败，当前显示 2026 年本地占位数据。',
      images: ['cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-10.png']
    }
  ];

  return seeds.map((item) => ({
    _id: `seed-${item.year}`,
    createdAt: new Date(item.year, 0, 1).getTime(),
    content: item.content,
    images: item.images,
    authorName,
    authorAvatar,
    likes: [],
    comments: [],
    location: '打开刘润朋友圈'
  }));
}


Page({
  data: {
    loading: true,
    showAdminEntry: true,
    moduleEnabled: true,
    pageSize: 50,
    offset: 0,
    hasMore: true,
    loadingMore: false,
    coverData: {
      backgroundImage: '/assets/moments-cover.jpg',
      backgroundFileId: '',
      avatar: '/assets/avatars/liurun.jpg',
      nickname: '刘润',
      signature: '进化岛创始人，和你一起见证进化的力量'
    },
    midyearEntry: {
      title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
      subtitle: '\u6211\u7684\u5165\u573a\u3001\u5927\u4f1a\u6307\u5357\u3001\u798f\u5229\u9886\u53d6',
      ctaText: '\u8fdb\u5165\u4e13\u533a'
    },
    postsList: []
  },

  onShow() {
    this.updateTabBarSelection(0);
    this.refreshConfig();
  },

  updateTabBarSelection(selected) {
    if (typeof this.getTabBar !== 'function') return;
    const tabBar = this.getTabBar();
    if (!tabBar || typeof tabBar.setData !== 'function') return;
    tabBar.setData({ selected });
  },

  async bootstrap() {
    await this.refreshConfig(true);
    if (this.data.moduleEnabled) {
      this.loadPosts({ reset: true });
    } else {
      this.setData({ loading: false, postsList: [] });
    }
  },

  async refreshConfig(force = false) {
    const app = getApp();
    if (!app || !app.loadAppConfig) return;
    const config = await app.loadAppConfig(force);
    this.applyConfig(config);
    if (app.redirectToHomeOnce) {
      app.redirectToHomeOnce(this.route);
    }
    if (this.data.moduleEnabled && this.data.postsList.length === 0 && !this.data.loading) {
      this.loadPosts({ reset: true });
    }
  },

  applyConfig(config) {
    const modules = (config && config.modules) ? config.modules : {};
    const moduleEnabled = modules.timeline !== false;
    const showAdminEntry = config ? Boolean(config.adminEntry) : this.data.showAdminEntry;
    const cover = (config && config.cover) ? config.cover : {};
    const coverSource = String(cover.imageUrl || cover.imageFileId || '').trim();
    const nextCoverData = coverSource
      ? {
          ...this.data.coverData,
          backgroundImage: coverSource,
          backgroundFileId: coverSource.startsWith('cloud://') ? coverSource : ''
        }
      : this.data.coverData;

    if (!moduleEnabled) {
      this.setData({ moduleEnabled, showAdminEntry, coverData: nextCoverData, loading: false, postsList: [] }, () => {
        if (coverSource.startsWith('cloud://')) {
          this.resolveCoverBackground();
        }
      });
      return;
    }
    this.setData({ moduleEnabled, showAdminEntry, coverData: nextCoverData }, () => {
      if (coverSource.startsWith('cloud://')) {
        this.resolveCoverBackground();
      }
    });
  },

  resolveCoverBackground() {
    const coverData = this.data.coverData || {};
    const fileId = coverData.backgroundFileId || coverData.backgroundImage || '';
    if (!fileId || !fileId.startsWith('cloud://')) return;

    const envId = getApp().globalData.envId;
    if (!wx.cloud || !wx.cloud.getTempFileURL) return;
    wx.cloud.getTempFileURL({
      fileList: [fileId],
      config: { env: envId },
      success: (res) => {
        const file = res.fileList && res.fileList[0];
        if (file && file.tempFileURL) {
          this.setData({
            coverData: {
              ...coverData,
              backgroundImage: file.tempFileURL
            }
          });
          return;
        }
        wx.cloud.downloadFile({
          fileID: fileId,
          config: { env: envId },
          success: (downloadRes) => {
            if (downloadRes && downloadRes.tempFilePath) {
              this.setData({
                coverData: {
                  ...coverData,
                  backgroundImage: downloadRes.tempFilePath
                }
              });
            }
          },
          fail: (error) => {
            console.warn('鐏忎線娼伴崶鍓у娑撳娴囨径杈Е:', error);
          }
        });
      },
      fail: (err) => {
        console.warn('鐏忎線娼伴崶鍓у閸︽澘娼冮懢宄板絿婢惰精瑙?', err);
        wx.cloud.downloadFile({
          fileID: fileId,
          config: { env: envId },
          success: (downloadRes) => {
            if (downloadRes && downloadRes.tempFilePath) {
              this.setData({
                coverData: {
                  ...coverData,
                  backgroundImage: downloadRes.tempFilePath
                }
              });
            }
          },
          fail: (error) => {
            console.warn('鐏忎線娼伴崶鍓у娑撳娴囨径杈Е:', error);
          }
        });
      }
    });
  },

  formatDate(dateObj) {
    if (!dateObj || !(dateObj instanceof Date)) return '';
    const utcMs = dateObj.getTime() + (dateObj.getTimezoneOffset() * 60 * 1000);
    const shanghaiDate = new Date(utcMs + (8 * 60 * 60 * 1000));
    const year = shanghaiDate.getUTCFullYear();
    const month = String(shanghaiDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(shanghaiDate.getUTCDate()).padStart(2, '0');
    const hour = String(shanghaiDate.getUTCHours()).padStart(2, '0');
    const minute = String(shanghaiDate.getUTCMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hour}:${minute}`;
  },

  normalizeDate(rawDate) {
    if (!rawDate) return null;
    if (rawDate instanceof Date) return rawDate;
    if (typeof rawDate === 'number') {
      const numDate = new Date(rawDate);
      return Number.isNaN(numDate.getTime()) ? null : numDate;
    }
    if (typeof rawDate === 'object' && typeof rawDate.toDate === 'function') {
      return rawDate.toDate();
    }
    const parsed = new Date(rawDate);
    if (!Number.isNaN(parsed.getTime())) return parsed;

    const match = String(rawDate).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);
      const fallback = new Date(year, month, day);
      return Number.isNaN(fallback.getTime()) ? null : fallback;
    }
    return null;
  },

  sanitizePostContent(rawContent) {
    const text = String(rawContent || '')
      .replace(TRAILING_ORIGINAL_RE, '')
      .replace(WEIBO_MEDIA_SUFFIX_RE, '')
      .replace(GROUP_IMAGES_HINT_RE, '')
      .replace(/\[([^\]\n]{1,80})\]\((https?:\/\/[^\s)]+)\)/ig, '$1')
      .replace(/https?:\/\/[^\s]+/ig, '')
      .replace(LINK_LABEL_RE, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n');
    return text.trim();
  },

  shouldHidePost(doc = {}) {
    const fragments = [
      doc.content,
      doc.link,
      doc.linkText,
      doc.linkLabel,
      doc.article_url,
      doc.articleUrl,
      doc.weibo_url,
      doc.weiboUrl
    ];

    if (Array.isArray(doc.links)) {
      doc.links.forEach((item) => {
        if (!item) return;
        if (typeof item === 'string') {
          fragments.push(item);
          return;
        }
        if (typeof item === 'object') {
          fragments.push(item.url || '', item.href || '', item.text || '', item.label || '');
        }
      });
    }

    const joined = fragments.filter(Boolean).join(' ');
    return TOUTIAO_POST_RE.test(joined);
  },

  normalizePost(doc) {
    const createdAt = this.normalizeDate(doc.createdAt);
    const pinnedAt = this.normalizeDate(doc.pinnedAt);
    const imageEntries = Array.isArray(doc.imageEntries) ? doc.imageEntries : [];
    const imageUrls = Array.isArray(doc.imageUrls) ? doc.imageUrls.slice() : [];
    let images = Array.isArray(doc.images) ? doc.images.slice() : [];
    const imageFileIds = Array.isArray(doc.imageFileIds) ? doc.imageFileIds.slice() : [];
    const toImageValue = (entry) => {
      if (!entry) return '';
      if (typeof entry === 'string') return entry;
      if (typeof entry === 'object') {
        return entry.value || entry.fileId || entry.fileID || entry.cloudId || entry.url || entry.src || entry.path || '';
      }
      return '';
    };
    const uniqueImages = (list) => {
      const seen = new Set();
      const out = [];
      (list || []).forEach((item) => {
        const value = String(item || '').trim();
        if (!value || seen.has(value)) return;
        seen.add(value);
        out.push(value);
      });
      return out;
    };

    if (imageUrls.length > 0) {
      images = imageUrls;
    } else if (imageEntries.length > 0) {
      images = imageEntries
        .map(toImageValue)
        .filter(Boolean);
    } else if (images.length === 0 && imageFileIds.length > 0) {
      images = imageFileIds.slice();
    } else if (imageFileIds.length > 0) {
      images = images.concat(imageFileIds);
    }
    images = uniqueImages(images);

    return {
      id: doc._id || doc.id || '',
      year: doc.year || (createdAt ? String(createdAt.getFullYear()) : ''),
      date: doc.date || (createdAt ? this.formatDate(createdAt) : ''),
      content: this.sanitizePostContent(doc.content),
      links: [],
      images,
      imageEntries,
      imageFileIds,
      likes: Array.isArray(doc.likes) ? doc.likes : [],
      comments: [],
      nickname: doc.authorName || '',
      avatar: doc.authorAvatar || '',
      link: '',
      linkText: '',
      videoUrl: doc.videoUrl || doc.video || '',
      videoFileId: doc.videoFileId || '',
      location: doc.location || '',
      viewCount: Number(doc.viewCount || 0) || 0,
      createdAt: createdAt ? createdAt.getTime() : 0,
      isPinned: Boolean(doc.isPinned),
      pinnedAt: pinnedAt ? pinnedAt.getTime() : 0
    };
  },

  sortPosts(list) {
    return list.slice().sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      const pinDiff = (b.pinnedAt || 0) - (a.pinnedAt || 0);
      if (pinDiff !== 0) return pinDiff;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  },

  getViewClientId() {
    if (this._viewClientId) return this._viewClientId;
    const key = 'timeline_view_client_id';
    let clientId = '';
    try {
      clientId = String(wx.getStorageSync(key) || '').trim();
      if (!clientId) {
        clientId = `v_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
        wx.setStorageSync(key, clientId);
      }
    } catch (error) {
      clientId = `v_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    }
    this._viewClientId = clientId;
    return clientId;
  },

  applyTrackedViewCount(trackedPostIds = []) {
    const trackedSet = new Set(
      (Array.isArray(trackedPostIds) ? trackedPostIds : [])
        .map(item => String(item || '').trim())
        .filter(Boolean)
    );
    if (!trackedSet.size) return;
    const currentList = Array.isArray(this.data.postsList) ? this.data.postsList : [];
    if (!currentList.length) return;

    let changed = false;
    const nextList = currentList.map((item) => {
      const postId = String(item && item.id ? item.id : '').trim();
      if (postId && trackedSet.has(postId)) {
        changed = true;
        return {
          ...item,
          viewCount: (Number(item.viewCount || 0) || 0) + 1
        };
      }
      return item;
    });

    if (changed) {
      this.setData({ postsList: nextList });
    }
  },

  async trackPostViews(posts = []) {
    if (!wx.cloud || !wx.cloud.callFunction) return;
    const postIds = Array.from(new Set(
      (Array.isArray(posts) ? posts : [])
        .map(item => String(item && item.id ? item.id : '').trim())
        .filter(Boolean)
    )).slice(0, 100);
    if (!postIds.length) return;

    const clientId = this.getViewClientId();
    const envId = getApp().globalData.envId;
    try {
      const res = await wx.cloud.callFunction({
        name: 'posts',
        data: {
          action: 'trackViews',
          postIds,
          clientId
        },
        config: { env: envId }
      });
      const result = res && res.result ? res.result : {};
      if (result.code !== 0 || !result.data) return;
      this.applyTrackedViewCount(result.data.trackedPostIds || []);
    } catch (error) {
      // tracking failure should not affect timeline render
    }
  },

  async resolveImageUrls(posts) {
    const fileIdList = [];
    const indexMap = [];

    posts.forEach((post, postIndex) => {
      const images = Array.isArray(post.images) ? post.images : [];
      images.forEach((item, idx) => {
        if (typeof item === 'string' && item.startsWith('cloud://')) {
          fileIdList.push(item);
          indexMap.push({ postIndex, idx, fileId: item });
        }
      });
    });

    if (fileIdList.length === 0) return posts;

    if (!wx.cloud || !wx.cloud.getTempFileURL) return posts;

    const envId = getApp().globalData.envId;
    await new Promise((resolve) => {
      wx.cloud.getTempFileURL({
        fileList: fileIdList,
        config: {
          env: envId
        },
        success: (res) => {
          const urlMap = {};
          (res.fileList || []).forEach(item => {
            if (item.fileID && item.tempFileURL) {
              urlMap[item.fileID] = item.tempFileURL;
            }
          });

          indexMap.forEach(({ postIndex, idx, fileId }) => {
            const url = urlMap[fileId];
            if (url && posts[postIndex] && posts[postIndex].images) {
              posts[postIndex].images[idx] = url;
            }
          });
          resolve();
        },
        fail: (error) => {
          console.warn('閸ュ墽澧栭崷鏉挎絻閼惧嘲褰囨径杈Е:', error);
          resolve();
        }
      });
    });

    return posts;
  },

  async seedPostsOnce() {
    if (this._seeded) return;
    this._seeded = true;

    const envId = getApp().globalData.envId;
    try {
      await wx.cloud.callFunction({
        name: 'posts',
        data: {
          action: 'seed'
        },
        config: {
          env: envId
        }
      });
    } catch (error) {
      console.warn('闁告帗绻傞～鎰板礌閺嵮冃楅柟顑跨閵囨垹鎷?', error);
    }
  },

  buildFallbackPosts() {
    const raw = buildMockPosts();
    return raw.map(item => this.normalizePost(item));
  },

  async loadPosts(options = {}) {
    const { reset = true } = options;

    if (!this.data.moduleEnabled) return;

    const pageSize = Number(this.data.pageSize) || 50;
    const offset = reset ? 0 : (Number(this.data.offset) || 0);

    if (!reset) {
      if (this.data.loadingMore || !this.data.hasMore) return;
      this.setData({ loadingMore: true });
    } else {
      wx.showLoading({
        title: '閸旂姾娴囨稉?..',
        mask: true
      });
      this.setData({ loading: true, offset: 0, hasMore: true });
    }

    try {
      const envId = getApp().globalData.envId;
      const res = await wx.cloud.callFunction({
        name: 'posts',
        data: {
          action: 'list',
          limit: pageSize,
          offset
        },
        config: {
          env: envId
        }
      });

      const result = res.result || {};
      const list = (result.code === 0 && Array.isArray(result.data)) ? result.data : [];
      const tempUrlReady = Boolean(result.tempUrlReady);
      const coverImageUrl = result.coverImageUrl || '';
      const nextOffset = typeof result.nextOffset === 'number' ? result.nextOffset : (offset + list.length);
      const hasMore = typeof result.hasMore === 'boolean' ? result.hasMore : (list.length >= pageSize);

      if (reset && (result.code === 404 || list.length === 0) && !this._seeded) {
        await this.seedPostsOnce();
        return this.loadPosts({ reset: true });
      }

      let postsList = list
        .filter(doc => !this.shouldHidePost(doc))
        .map(doc => this.normalizePost(doc));
      if (!tempUrlReady) {
        postsList = await this.resolveImageUrls(postsList);
      }

      if (reset && postsList.length === 0) {
        postsList = this.buildFallbackPosts();
        if (!tempUrlReady) {
          postsList = await this.resolveImageUrls(postsList);
        }
      }

      if (!this.data.coverData.backgroundImage) {
        if (coverImageUrl) {
          this.setData({
            coverData: {
              ...this.data.coverData,
              backgroundImage: coverImageUrl
            }
          });
        } else {
          this.resolveCoverBackground();
        }
      }

      let merged = postsList;
      if (!reset) {
        const existing = Array.isArray(this.data.postsList) ? this.data.postsList : [];
        const seen = new Set(existing.map(item => String(item && item.id ? item.id : '')));
        merged = existing.concat(postsList.filter(item => item && item.id && !seen.has(String(item.id))));
      }

      this.setData({
        postsList: this.sortPosts(merged),
        loading: false,
        loadingMore: false,
        offset: nextOffset,
        hasMore
      });

      this.trackPostViews(postsList);
      wx.hideLoading();
    } catch (error) {
      console.error('閸旂姾娴囨径杈Е:', error);
      if (reset) {
        await this.handleLoadError();
      } else {
        this.setData({ loadingMore: false });
/*
        wx.showToast({ title: '閸旂姾娴囬弴鏉戭樋婢惰精瑙?, icon: 'none' });
*/
        wx.showToast({ title: '\u52a0\u8f7d\u66f4\u591a\u5931\u8d25', icon: 'none' });
      }
    }
  },

  async handleLoadError() {
    wx.hideLoading();
    wx.showToast({
/*
      title: '閸愬懎顔愰崝鐘烘祰婢惰精瑙﹂敍灞藉嚒鐏炴洜銇氱粈杞扮伐',
*/
      title: '\u4e91\u7aef\u6570\u636e\u52a0\u8f7d\u5931\u8d25\uff0c\u5df2\u5207\u6362\u5230\u672c\u5730\u5360\u4f4d\u5185\u5bb9',
      icon: 'none',
      duration: 2000
    });

    let postsList = this.buildFallbackPosts();
    postsList = await this.resolveImageUrls(postsList);

    this.setData({
      postsList: this.sortPosts(postsList),
      loading: false
    });
  },

  onPullDownRefresh() {
    this.loadPosts({ reset: true });

    setTimeout(() => {
      wx.stopPullDownRefresh();
    }, 1000);
  },

  onReachBottom() {
    this.loadPosts({ reset: false });
  },

  onLoad() {
    enablePageShareMenu();
    this.bootstrap();
  },

  onOpenMidyearHub() {
    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_ENTRY_CLICK, {
      scope: 'conference',
      pageKey: 'timeline',
      source: 'click'
    });
    wx.navigateTo({
      url: '/pages/midyear-hub/midyear-hub',
      fail: (err) => {
        console.error('open midyear hub failed:', err);
        wx.showToast({
          title: '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5',
          icon: 'none'
        });
      }
    });
  },

  onOpenLiurunMiniApp() {
    wx.navigateToMiniProgram({
      appId: LIURUN_APP.appId,
      path: LIURUN_APP.path,
      envVersion: 'release',
      success: () => {},
      fail: (err) => {
/*
        console.error('鐠哄疇娴嗘径杈Е:', err);
        wx.showToast({ title: '鐠哄疇娴嗘径杈Е閿涘矁顕粙宥呮倵閸愬秷鐦?, icon: 'none' });
*/
        console.error('open liurun mini app failed:', err);
        wx.showToast({ title: '\u6253\u5f00\u5218\u6da6\u670b\u53cb\u5708\u5931\u8d25', icon: 'none' });
      }
    });
  },

  goAdmin() {
    wx.navigateTo({
      url: '/pages/admin/admin'
    });
  },

  ...shareHandlers
});

