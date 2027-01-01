// 全国实时油价面板与通知 — Surge 原生移植版
// 原版来源：https://egern.pages.dev/modules/IBL3ND/module/Oil_Widget.yaml
// 数据源（均为公开油价页面，无遥测/上报）：
//   1. 主源：http://m.qiyoujiage.com/{province}/{city}.shtml（实时油价 + 下轮调价日期与预测）
//   2. 测算：https://oil.315i.com/chengpy.html（金联创工作日测算与调价窗口期，可选更新）
//   3. 兜底：https://datacenter-web.eastmoney.com（仅主源失败且无缓存时提供省份历史基准价，不冒充预测）
// 参数由 .sgmodule 的 #!arguments 传入，格式 KEY=value 以 #@# 分隔。

const DEFAULT_REGION_SLUG = 'hainan/haikou';
const DEFAULT_POLICY = 'DIRECT';
const CACHE_PREFIX = 'oil_widget_cache_v1_';
const NOTIFY_SIG_PREFIX = 'oil_adjust_notify_sig_v1_';
const HTTP_TIMEOUT_SEC = 12;
const JLC_TIMEOUT_SEC = 10;
const GLOBAL_BUDGET_MS = 26000;

const REGION_MAP = {
  '北京': 'beijing',
  '上海': 'shanghai',
  '天津': 'tianjin',
  '重庆': 'chongqing',
  '广东-深圳': 'guangdong/shenzhen',
  '广东-广州': 'guangdong/guangzhou',
  '广东-韶关': 'guangdong/shaoguan',
  '广东-珠海': 'guangdong/zhuhai',
  '广东-汕头': 'guangdong/shantou',
  '广东-佛山': 'guangdong/foshan',
  '广东-江门': 'guangdong/jiangmen',
  '广东-湛江': 'guangdong/zhanjiang',
  '广东-茂名': 'guangdong/maoming',
  '广东-肇庆': 'guangdong/zhaoqing',
  '广东-惠州': 'guangdong/huizhou',
  '广东-梅州': 'guangdong/meizhou',
  '广东-汕尾': 'guangdong/shanwei',
  '广东-河源': 'guangdong/heyuan',
  '广东-阳江': 'guangdong/yangjiang',
  '广东-清远': 'guangdong/qingyuan',
  '广东-东莞': 'guangdong/dongguan',
  '广东-中山': 'guangdong/zhongshan',
  '广东-潮州': 'guangdong/chaozhou',
  '广东-揭阳': 'guangdong/jieyang',
  '广东-云浮': 'guangdong/yunfu',
  '江苏-南京': 'jiangsu/nanjing',
  '江苏-无锡': 'jiangsu/wuxi',
  '江苏-徐州': 'jiangsu/xuzhou',
  '江苏-常州': 'jiangsu/changzhou',
  '江苏-苏州': 'jiangsu/suzhou',
  '江苏-南通': 'jiangsu/nantong',
  '江苏-连云港': 'jiangsu/lianyungang',
  '江苏-淮安': 'jiangsu/huaian',
  '江苏-盐城': 'jiangsu/yancheng',
  '江苏-扬州': 'jiangsu/yangzhou',
  '江苏-镇江': 'jiangsu/zhenjiang',
  '江苏-泰州': 'jiangsu/taizhou',
  '江苏-宿迁': 'jiangsu/suqian',
  '浙江-杭州': 'zhejiang/hangzhou',
  '浙江-宁波': 'zhejiang/ningbo',
  '浙江-温州': 'zhejiang/wenzhou',
  '浙江-嘉兴': 'zhejiang/jiaxing',
  '浙江-湖州': 'zhejiang/huzhou',
  '浙江-绍兴': 'zhejiang/shaoxing',
  '浙江-金华': 'zhejiang/jinhua',
  '浙江-衢州': 'zhejiang/quzhou',
  '浙江-舟山': 'zhejiang/zhoushan',
  '浙江-台州': 'zhejiang/taizhou',
  '浙江-丽水': 'zhejiang/lishui',
  '山东-济南': 'shandong/jinan',
  '山东-青岛': 'shandong/qingdao',
  '山东-淄博': 'shandong/zibo',
  '山东-枣庄': 'shandong/zaozhuang',
  '山东-东营': 'shandong/dongying',
  '山东-烟台': 'shandong/yantai',
  '山东-潍坊': 'shandong/weifang',
  '山东-济宁': 'shandong/jining',
  '山东-泰安': 'shandong/taian',
  '山东-威海': 'shandong/weihai',
  '山东-日照': 'shandong/rizhao',
  '山东-莱芜': 'shandong/laiwu',
  '山东-临沂': 'shandong/linyi',
  '山东-德州': 'shandong/dezhou',
  '山东-聊城': 'shandong/liaocheng',
  '山东-滨州': 'shandong/binzhou',
  '山东-菏泽': 'shandong/heze',
  '河南-郑州': 'henan/zhengzhou',
  '河南-开封': 'henan/kaifeng',
  '河南-洛阳': 'henan/luoyang',
  '河南-平顶山': 'henan/pingdingshan',
  '河南-安阳': 'henan/anyang',
  '河南-鹤壁': 'henan/hebi',
  '河南-新乡': 'henan/xinxiang',
  '河南-焦作': 'henan/jiaozuo',
  '河南-濮阳': 'henan/puyang',
  '河南-许昌': 'henan/xuchang',
  '河南-漯河': 'henan/luohe',
  '河南-三门峡': 'henan/sanmenxia',
  '河南-南阳': 'henan/nanyang',
  '河南-商丘': 'henan/shangqiu',
  '河南-信阳': 'henan/xinyang',
  '河南-周口': 'henan/zhoukou',
  '河南-驻马店': 'henan/zhumadian',
  '河北-石家庄': 'hebei/shijiazhuang',
  '河北-唐山': 'hebei/tangshan',
  '河北-秦皇岛': 'hebei/qinhuangdao',
  '河北-邯郸': 'hebei/handan',
  '河北-邢台': 'hebei/xingtai',
  '河北-保定': 'hebei/baoding',
  '河北-张家口': 'hebei/zhangjiakou',
  '河北-承德': 'hebei/chengde',
  '河北-沧州': 'hebei/cangzhou',
  '河北-廊坊': 'hebei/langfang',
  '河北-衡水': 'hebei/hengshui',
  '四川-成都': 'sichuan/chengdu',
  '四川-自贡': 'sichuan/zigong',
  '四川-攀枝花': 'sichuan/panzhihua',
  '四川-泸州': 'sichuan/luzhou',
  '四川-德阳': 'sichuan/deyang',
  '四川-绵阳': 'sichuan/mianyang',
  '四川-广元': 'sichuan/guangyuan',
  '四川-遂宁': 'sichuan/suining',
  '四川-内江': 'sichuan/neijiang',
  '四川-乐山': 'sichuan/leshan',
  '四川-南充': 'sichuan/nanchong',
  '四川-眉山': 'sichuan/meishan',
  '四川-宜宾': 'sichuan/yibin',
  '四川-广安': 'sichuan/guangan',
  '四川-达州': 'sichuan/dazhou',
  '四川-雅安': 'sichuan/yaan',
  '四川-巴中': 'sichuan/bazhong',
  '四川-资阳': 'sichuan/ziyang',
  '四川-阿坝': 'sichuan/aba',
  '四川-甘孜': 'sichuan/ganzi',
  '四川-凉山': 'sichuan/liangshan',
  '湖北-武汉': 'hubei/wuhan',
  '湖北-黄石': 'hubei/huangshi',
  '湖北-十堰': 'hubei/shiyan',
  '湖北-宜昌': 'hubei/yichang',
  '湖北-襄樊': 'hubei/xiangfan',
  '湖北-襄阳': 'hubei/xiangfan',
  '湖北-鄂州': 'hubei/ezhou',
  '湖北-荆门': 'hubei/jingmen',
  '湖北-孝感': 'hubei/xiaogan',
  '湖北-荆州': 'hubei/jingzhou',
  '湖北-黄冈': 'hubei/huanggang',
  '湖北-咸宁': 'hubei/xianning',
  '湖北-随州': 'hubei/suizhou',
  '湖北-恩施': 'hubei/enshi',
  '湖南-长沙': 'hunan/changsha',
  '湖南-株洲': 'hunan/zhuzhou',
  '湖南-湘潭': 'hunan/xiangtan',
  '湖南-衡阳': 'hunan/hengyang',
  '湖南-邵阳': 'hunan/shaoyang',
  '湖南-岳阳': 'hunan/yueyang',
  '湖南-常德': 'hunan/changde',
  '湖南-张家界': 'hunan/zhangjiajie',
  '湖南-益阳': 'hunan/yiyang',
  '湖南-郴州': 'hunan/chenzhou',
  '湖南-永州': 'hunan/yongzhou',
  '湖南-怀化': 'hunan/huaihua',
  '湖南-娄底': 'hunan/loudi',
  '湖南-湘西': 'hunan/xiangxi',
  '安徽-合肥': 'anhui/hefei',
  '安徽-芜湖': 'anhui/wuhu',
  '安徽-蚌埠': 'anhui/bengbu',
  '安徽-淮南': 'anhui/huainan',
  '安徽-马鞍山': 'anhui/maanshan',
  '安徽-淮北': 'anhui/huaibei',
  '安徽-铜陵': 'anhui/tongling',
  '安徽-安庆': 'anhui/anqing',
  '安徽-黄山': 'anhui/huangshan',
  '安徽-滁州': 'anhui/chuzhou',
  '安徽-阜阳': 'anhui/fuyang',
  '安徽-宿州': 'anhui/suzhou',
  '安徽-巢湖': 'anhui/chaohu',
  '安徽-六安': 'anhui/luan',
  '安徽-亳州': 'anhui/bozhou',
  '安徽-池州': 'anhui/chizhou',
  '安徽-宣城': 'anhui/xuancheng',
  '福建-福州': 'fujian/fuzhou',
  '福建-厦门': 'fujian/xiamen',
  '福建-莆田': 'fujian/putian',
  '福建-三明': 'fujian/sanming',
  '福建-泉州': 'fujian/quanzhou',
  '福建-漳州': 'fujian/zhangzhou',
  '福建-南平': 'fujian/nanping',
  '福建-龙岩': 'fujian/longyan',
  '福建-宁德': 'fujian/ningde',
  '江西-南昌': 'jiangxi/nanchang',
  '江西-景德镇': 'jiangxi/jingdezhen',
  '江西-萍乡': 'jiangxi/pingxiang',
  '江西-九江': 'jiangxi/jiujiang',
  '江西-新余': 'jiangxi/xinyu',
  '江西-鹰潭': 'jiangxi/yingtan',
  '江西-赣州': 'jiangxi/ganzhou',
  '江西-吉安': 'jiangxi/jian',
  '江西-宜春': 'jiangxi/yichun',
  '江西-抚州': 'jiangxi/fuzhou',
  '江西-上饶': 'jiangxi/shangrao',
  '辽宁-沈阳': 'liaoning/shenyang',
  '辽宁-大连': 'liaoning/dalian',
  '辽宁-鞍山': 'liaoning/anshan',
  '辽宁-抚顺': 'liaoning/fushun',
  '辽宁-本溪': 'liaoning/benxi',
  '辽宁-丹东': 'liaoning/dandong',
  '辽宁-锦州': 'liaoning/jinzhou',
  '辽宁-营口': 'liaoning/yingkou',
  '辽宁-阜新': 'liaoning/fuxin',
  '辽宁-辽阳': 'liaoning/liaoyang',
  '辽宁-盘锦': 'liaoning/panjin',
  '辽宁-铁岭': 'liaoning/tieling',
  '辽宁-朝阳': 'liaoning/chaoyang',
  '辽宁-葫芦岛': 'liaoning/huludao',
  '陕西-西安': 'shanxi-3/xian',
  '陕西-铜川': 'shanxi-3/tongchuan',
  '陕西-宝鸡': 'shanxi-3/baoji',
  '陕西-咸阳': 'shanxi-3/xianyang',
  '陕西-渭南': 'shanxi-3/weinan',
  '陕西-延安': 'shanxi-3/yanan',
  '陕西-汉中': 'shanxi-3/hanzhong',
  '陕西-榆林': 'shanxi-3/yulin',
  '陕西-安康': 'shanxi-3/ankang',
  '陕西-商洛': 'shanxi-3/shangluo',
  '海南-海口': 'hainan/haikou',
  '海南-三亚': 'hainan/sanya',
  '山西-太原': 'shanxi/taiyuan',
  '山西-大同': 'shanxi/datong',
  '山西-阳泉': 'shanxi/yangquan',
  '山西-长治': 'shanxi/changzhi',
  '山西-晋城': 'shanxi/jincheng',
  '山西-朔州': 'shanxi/shuozhou',
  '山西-晋中': 'shanxi/jinzhong',
  '山西-运城': 'shanxi/yuncheng',
  '山西-忻州': 'shanxi/xinzhou',
  '山西-临汾': 'shanxi/linfen',
  '山西-吕梁': 'shanxi/lvliang',
  '吉林-长春': 'jilin/changchun',
  '吉林-吉林市': 'jilin/jilinshi',
  '吉林-四平': 'jilin/siping',
  '吉林-辽源': 'jilin/liaoyuan',
  '吉林-通化': 'jilin/tonghua',
  '吉林-白山': 'jilin/baishan',
  '吉林-松原': 'jilin/songyuan',
  '吉林-白城': 'jilin/baicheng',
  '吉林-延边': 'jilin/yanbian',
  '黑龙江-哈尔滨': 'heilongjiang/haerbin',
  '黑龙江-齐齐哈尔': 'heilongjiang/qiqihar',
  '黑龙江-鸡西': 'heilongjiang/jixi',
  '黑龙江-鹤岗': 'heilongjiang/hegang',
  '黑龙江-双鸭山': 'heilongjiang/shuangyashan',
  '黑龙江-大庆': 'heilongjiang/daqing',
  '黑龙江-伊春市': 'heilongjiang/yichunshi',
  '黑龙江-佳木斯': 'heilongjiang/jiamusi',
  '黑龙江-七台河': 'heilongjiang/qitaihe',
  '黑龙江-牡丹江': 'heilongjiang/mudanjiang',
  '黑龙江-黑河': 'heilongjiang/heihe',
  '黑龙江-绥化': 'heilongjiang/suihua',
  '黑龙江-大兴安岭': 'heilongjiang/daxinganling',
  '云南-昆明': 'yunnan/kunming',
  '云南-曲靖': 'yunnan/qujing',
  '云南-玉溪': 'yunnan/yuxi',
  '云南-保山': 'yunnan/baoshan',
  '云南-昭通': 'yunnan/zhaotong',
  '云南-丽江': 'yunnan/lijiang',
  '云南-普洱': 'yunnan/puer',
  '云南-临沧': 'yunnan/lincang',
  '云南-楚雄': 'yunnan/chuxiong',
  '云南-红河': 'yunnan/honghe',
  '云南-文山': 'yunnan/wenshan',
  '云南-西双版纳': 'yunnan/xishuangbanna',
  '云南-大理': 'yunnan/dali',
  '云南-德宏': 'yunnan/dehong',
  '云南-怒江': 'yunnan/nujiang',
  '云南-迪庆': 'yunnan/diqing',
  '贵州-贵阳': 'guizhou/guiyang',
  '贵州-六盘水': 'guizhou/liupanshui',
  '贵州-遵义': 'guizhou/zunyi',
  '贵州-安顺': 'guizhou/anshun',
  '贵州-铜仁': 'guizhou/tongren',
  '贵州-黔西南': 'guizhou/qianxinan',
  '贵州-毕节': 'guizhou/bijie',
  '贵州-黔东南': 'guizhou/qiandongnan',
  '贵州-黔南': 'guizhou/qiannan',
  '广西-南宁': 'guangxi/nanning',
  '广西-柳州': 'guangxi/liuzhou',
  '广西-桂林': 'guangxi/guilin',
  '广西-梧州': 'guangxi/wuzhou',
  '广西-北海': 'guangxi/beihai',
  '广西-防城港': 'guangxi/fangchenggang',
  '广西-钦州': 'guangxi/qinzhou',
  '广西-贵港': 'guangxi/guigang',
  '广西-玉林': 'guangxi/yulin',
  '广西-百色': 'guangxi/baise',
  '广西-贺州': 'guangxi/hezhou',
  '广西-河池': 'guangxi/hechi',
  '广西-来宾': 'guangxi/laibin',
  '广西-崇左': 'guangxi/chongzuo',
  '甘肃-兰州': 'gansu/lanzhou',
  '甘肃-嘉峪关': 'gansu/jiayuguan',
  '甘肃-金昌': 'gansu/jinchang',
  '甘肃-白银': 'gansu/baiyin',
  '甘肃-天水': 'gansu/tianshui',
  '甘肃-武威': 'gansu/wuwei',
  '甘肃-张掖': 'gansu/zhangye',
  '甘肃-平凉': 'gansu/pingliang',
  '甘肃-酒泉': 'gansu/jiuquan',
  '甘肃-庆阳': 'gansu/qingyang',
  '甘肃-定西': 'gansu/dingxi',
  '甘肃-陇南': 'gansu/longnan',
  '甘肃-临夏': 'gansu/linxia',
  '甘肃-甘南': 'gansu/gannan',
  '青海-西宁': 'qinghai/xining',
  '青海-海东': 'qinghai/haidong',
  '青海-海北': 'qinghai/haibei',
  '青海-黄南': 'qinghai/huangnan',
  '青海-海南州': 'qinghai/hailanzhou',
  '青海-果洛': 'qinghai/golog',
  '青海-玉树': 'qinghai/yushu',
  '青海-海西': 'qinghai/haixi',
  '宁夏-银川': 'ningxia/yinchuan',
  '宁夏-石嘴山': 'ningxia/shizuishan',
  '宁夏-吴忠': 'ningxia/wuzhong',
  '宁夏-固原': 'ningxia/guyuan',
  '宁夏-中卫': 'ningxia/zhongwei',
  '新疆-乌鲁木齐': 'xinjiang/wulumuqi',
  '新疆-克拉玛依': 'xinjiang/karamay',
  '新疆-吐鲁番': 'xinjiang/turpan',
  '新疆-哈密': 'xinjiang/hami',
  '新疆-昌吉': 'xinjiang/changji',
  '新疆-博尔塔拉': 'xinjiang/bortala',
  '新疆-巴音郭楞': 'xinjiang/bayingolin',
  '新疆-阿克苏': 'xinjiang/aksu',
  '新疆-克孜勒苏': 'xinjiang/kizilsu',
  '新疆-喀什': 'xinjiang/kaxgar',
  '新疆-和田': 'xinjiang/hotan',
  '新疆-伊犁': 'xinjiang/ili',
  '新疆-塔城': 'xinjiang/tacheng',
  '新疆-阿勒泰': 'xinjiang/altay',
  '西藏-拉萨': 'xizang/lhasa',
  '西藏-昌都': 'xizang/changdu',
  '西藏-山南': 'xizang/shannan',
  '西藏-日喀则': 'xizang/rikeze',
  '西藏-那曲': 'xizang/naqu',
  '西藏-阿里': 'xizang/ali',
  '西藏-林芝': 'xizang/linzhi',
  '内蒙古-呼和浩特': 'neimenggu/huhehaote',
  '内蒙古-包头': 'neimenggu/baotou',
  '内蒙古-乌海': 'neimenggu/wuhai',
  '内蒙古-赤峰': 'neimenggu/chifeng',
  '内蒙古-通辽': 'neimenggu/tongliao',
  '内蒙古-鄂尔多斯': 'neimenggu/ordos',
  '内蒙古-呼伦贝尔': 'neimenggu/hulunbeir',
  '内蒙古-巴彦淖尔': 'neimenggu/bayannaoer',
  '内蒙古-乌兰察布': 'neimenggu/wulanchabu',
  '内蒙古-兴安盟': 'neimenggu/xinganmeng',
  '内蒙古-锡林郭勒': 'neimenggu/xilinguole',
  '内蒙古-阿拉善': 'neimenggu/alashan',
};

const CITY_MAP = {};
const COMPACT_REGION_MAP = {};
const PROVINCE_PINYIN = {};

function normalizeCompact(text) {
  return String(text || '')
    .trim()
    .replace(/[\s\-_/\\·,，]+/g, '')
    .replace(/(壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区|省|市)$/g, '')
    .replace(/省(?=.{2,})/, '');
}

Object.keys(REGION_MAP).forEach((k) => {
  const v = REGION_MAP[k];
  if (k.indexOf('-') !== -1) {
    const parts = k.split('-');
    const prov = parts[0];
    const city = parts[1];
    CITY_MAP[city] = v;
    const cityNoSuffix = city.replace(/市$/, '');
    if (!CITY_MAP[cityNoSuffix]) CITY_MAP[cityNoSuffix] = v;
    COMPACT_REGION_MAP[prov + city] = v;
    COMPACT_REGION_MAP[prov + cityNoSuffix] = v;
    if (!PROVINCE_PINYIN[prov]) PROVINCE_PINYIN[prov] = v.split('/')[0];
  } else {
    CITY_MAP[k] = v;
    COMPACT_REGION_MAP[k] = v;
    PROVINCE_PINYIN[k] = v;
  }
});

function resolveRegion(input) {
  const raw = String(input || '').trim();
  if (!raw) return DEFAULT_REGION_SLUG;

  if (REGION_MAP[raw]) return REGION_MAP[raw];
  if (CITY_MAP[raw]) return CITY_MAP[raw];
  if (PROVINCE_PINYIN[raw]) return PROVINCE_PINYIN[raw];

  // 支持 "广东深圳"、"广东/深圳"、"广东省深圳市"、"广东 深圳" 等写法
  const normalizedSlash = raw.replace(/[\s_/\\]+/g, '-');
  if (REGION_MAP[normalizedSlash]) return REGION_MAP[normalizedSlash];

  const compact = normalizeCompact(raw);
  if (COMPACT_REGION_MAP[compact]) return COMPACT_REGION_MAP[compact];
  if (CITY_MAP[compact]) return CITY_MAP[compact];
  if (PROVINCE_PINYIN[compact]) return PROVINCE_PINYIN[compact];

  // 再尝试去省名后缀 + 市名后缀，例如 "广东省-深圳市"
  const parts = raw.split(/[\s\-_/\\]+/).filter(Boolean).map((p) => p.replace(/(省|市|自治区)$/, ''));
  if (parts.length === 2) {
    const joined = parts[0] + parts[1];
    if (COMPACT_REGION_MAP[joined]) return COMPACT_REGION_MAP[joined];
  }

  // 允许直接传安全拼音路径，如 "henan/luoyang" 或 "beijing"
  const slug = raw.toLowerCase();
  if (/^[a-z0-9-]+(\/[a-z0-9-]+)?$/.test(slug)) return slug;

  return null;
}

function getProvinceNameFromSlug(slug) {
  const provSlug = String(slug || '').split('/')[0];
  const keys = Object.keys(PROVINCE_PINYIN);
  for (let i = 0; i < keys.length; i += 1) {
    if (PROVINCE_PINYIN[keys[i]] === provSlug) return keys[i];
  }
  return '';
}

function stripQuotes(val) {
  let s = String(val == null ? '' : val).trim();
  if (
    s.length >= 2 &&
    ((s[0] === '"' && s[s.length - 1] === '"') || (s[0] === "'" && s[s.length - 1] === "'"))
  ) {
    s = s.slice(1, -1).trim();
  }
  if (/^\{\{\{[^}]+\}\}\}$/.test(s)) return '';
  return s;
}

function parseArgs() {
  const env = {};
  if (typeof $argument === 'undefined' || $argument == null) return env;
  if (typeof $argument === 'object') {
    Object.keys($argument).forEach((key) => {
      env[key.trim()] = stripQuotes($argument[key]);
    });
    return env;
  }
  const raw = String($argument);
  const sep = raw.indexOf('#@#') !== -1 ? '#@#' : '&';
  raw.split(sep).forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) {
      const key = part.slice(0, i).trim();
      env[key] = stripQuotes(part.slice(i + 1));
    }
  });
  return env;
}

function isTrue(val, defaultVal) {
  if (val == null || String(val).trim() === '') return defaultVal;
  const s = String(val).trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes' || s === 'on') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === 'off') return false;
  return defaultVal;
}

function readJson(key) {
  try {
    const raw = $persistentStore.read(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function writeJson(key, obj) {
  try {
    $persistentStore.write(JSON.stringify(obj), key);
  } catch (_) {}
}

function httpGet(url, headers, timeoutSec, policy) {
  return new Promise((resolve) => {
    const opts = {
      url,
      headers: headers || {},
      timeout: timeoutSec || HTTP_TIMEOUT_SEC,
    };
    if (policy && String(policy).trim() && String(policy).trim().toUpperCase() !== 'AUTO') {
      opts.policy = String(policy).trim();
    }
    try {
      $httpClient.get(opts, (err, resp, data) => {
        if (err) {
          resolve({ ok: false, status: resp ? resp.status : 0, error: String(err), body: '' });
          return;
        }
        const status = resp && typeof resp.status === 'number' ? resp.status : 0;
        resolve({ ok: status === 200, status, error: status === 200 ? '' : `HTTP ${status}`, body: data || '' });
      });
    } catch (e) {
      resolve({ ok: false, status: 0, error: e && e.message ? e.message : String(e), body: '' });
    }
  });
}

// 统一使用北京时间 (UTC+8)
function getBeijingNowParts(nowMs) {
  const bj = new Date(nowMs + 8 * 3600 * 1000);
  return {
    year: bj.getUTCFullYear(),
    month: bj.getUTCMonth() + 1,
    day: bj.getUTCDate(),
    hour: bj.getUTCHours(),
    minute: bj.getUTCMinutes(),
    dayStartUtcMs: Date.UTC(bj.getUTCFullYear(), bj.getUTCMonth(), bj.getUTCDate()) - 8 * 3600 * 1000,
  };
}

function bjDateStartUtcMs(y, m, d) {
  return Date.UTC(y, m - 1, d) - 8 * 3600 * 1000;
}

function addWorkdaysBj(startMs, count) {
  let cur = startMs;
  let added = 0;
  while (added < count) {
    cur += 86400000;
    const wd = new Date(cur + 8 * 3600 * 1000).getUTCDay();
    if (wd !== 0 && wd !== 6) added += 1;
  }
  return cur;
}

function computeNextAdjDate(nextAdj, fcAdjFull, nowMs) {
  if (!nextAdj && !fcAdjFull) return null;
  const bjNow = getBeijingNowParts(nowMs);
  if (fcAdjFull && fcAdjFull.y && fcAdjFull.m && fcAdjFull.d) {
    const startMs = bjDateStartUtcMs(fcAdjFull.y, fcAdjFull.m, fcAdjFull.d);
    const daysLeft = Math.round((startMs - bjNow.dayStartUtcMs) / 86400000);
    return { y: fcAdjFull.y, m: fcAdjFull.m, d: fcAdjFull.d, startMs, endMs: startMs + 86400000, daysLeft };
  }
  let y = bjNow.year;
  let startMs = bjDateStartUtcMs(y, nextAdj.month, nextAdj.day);
  if (startMs < bjNow.dayStartUtcMs - 180 * 86400000) {
    y += 1;
    startMs = bjDateStartUtcMs(y, nextAdj.month, nextAdj.day);
  } else if (startMs > bjNow.dayStartUtcMs + 180 * 86400000) {
    y -= 1;
    startMs = bjDateStartUtcMs(y, nextAdj.month, nextAdj.day);
  }
  let guard = 0;
  while (startMs < bjNow.dayStartUtcMs && guard < 6) {
    startMs = addWorkdaysBj(startMs, 10);
    guard += 1;
  }
  const p = getBeijingNowParts(startMs);
  const daysLeft = Math.round((startMs - bjNow.dayStartUtcMs) / 86400000);
  return { y: p.year, m: p.month, d: p.day, startMs, endMs: startMs + 86400000, daysLeft };
}

function parseQiyoujiageHtml(html) {
  const result = {
    prices: { p92: null, p95: null, p98: null, diesel: null },
    regionName: '',
    nextAdj: null,
    forecast: null,
  };
  if (!html) return result;

  const titleMatch = html.match(/<title>([^_<]+)_/);
  if (titleMatch && titleMatch[1]) {
    result.regionName = titleMatch[1].replace(/(油价|实时|今日|最新|查询|价格)/g, '').trim();
  }

  const regPrice = /<dl>[\s\S]*?<dt>(.*油)<\/dt>[\s\S]*?<dd>(.*?)\(元\)<\/dd>/g;
  let m = null;
  let count = 0;
  while ((m = regPrice.exec(html)) !== null) {
    if (m.index === regPrice.lastIndex) regPrice.lastIndex += 1;
    const name = m[1].trim();
    const val = parseFloat(m[2].trim());
    if (!Number.isFinite(val) || val <= 1 || val >= 30) continue;
    if (name.indexOf('92') !== -1) { result.prices.p92 = val; count += 1; }
    else if (name.indexOf('95') !== -1) { result.prices.p95 = val; count += 1; }
    else if (name.indexOf('98') !== -1) { result.prices.p98 = val; count += 1; }
    else if (name.indexOf('0号') !== -1 || name.indexOf('0 号') !== -1 || name.indexOf('柴油') !== -1) {
      result.prices.diesel = val;
      count += 1;
    }
  }
  result.priceCount = count;

  const tishiMatch = html.match(/<div class="tishi">([\s\S]*?)<\/div>/);
  if (tishiMatch && tishiMatch[1]) {
    const cleanTishi = tishiMatch[1]
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const dm = cleanTishi.match(/(\d{1,2})月(\d{1,2})日/);
    if (dm) {
      result.nextAdj = { month: parseInt(dm[1], 10), day: parseInt(dm[2], 10) };
    }

    const fmRange = cleanTishi.match(/预计(上调|下调)(\d+)\s*元\/吨\s*[（(]\s*([\d.]+)\s*元\/升\s*[-~至]\s*([\d.]+)\s*元\/升\s*[）)]/);
    const fmTons = cleanTishi.match(/预计(上调|下调)(\d+)\s*元\/吨/);
    const fmLiter = cleanTishi.match(/预计(上调|下调)([\d.]+)\s*元\/升(?:\s*[-~至]\s*([\d.]+)\s*元\/升)?/);
    if (fmRange) {
      const dir = fmRange[1] === '下调' ? -1 : 1;
      const tons = parseInt(fmRange[2], 10);
      const low = parseFloat(fmRange[3]);
      const high = parseFloat(fmRange[4]);
      result.forecast = {
        dir: tons >= 50 ? dir : 0,
        tons,
        low,
        high,
        stranded: tons < 50,
        source: '汽油价格网',
        obsDate: '',
        workday: null,
      };
    } else if (fmTons) {
      const dir = fmTons[1] === '下调' ? -1 : 1;
      const tons = parseInt(fmTons[2], 10);
      result.forecast = {
        dir: tons >= 50 ? dir : 0,
        tons,
        low: Number((tons * 0.00075).toFixed(2)),
        high: Number((tons * 0.0009).toFixed(2)),
        stranded: tons < 50,
        source: '汽油价格网',
        obsDate: '',
        workday: null,
      };
    } else if (fmLiter) {
      const dir = fmLiter[1] === '下调' ? -1 : 1;
      const low = parseFloat(fmLiter[2]);
      const high = fmLiter[3] ? parseFloat(fmLiter[3]) : low;
      result.forecast = {
        dir,
        tons: null,
        low,
        high,
        stranded: false,
        source: '汽油价格网',
        obsDate: '',
        workday: null,
      };
    } else if (/搁浅|不变|不作调整/.test(cleanTishi)) {
      result.forecast = {
        dir: 0,
        tons: null,
        low: null,
        high: null,
        stranded: true,
        source: '汽油价格网',
        obsDate: '',
        workday: null,
      };
    }
  }

  return result;
}

function parseJlcHtml(html) {
  if (!html) return null;
  const clean = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ');

  // 1) 新版表格解析（2026年起）
  const tblM = clean.match(/对应幅度\(元\/吨\)\s*(\d{1,2}月\d{1,2}日)\s*(-?[\d.]+%)\s*.*?(上调|下调)(\d+)元\/吨/);
  const wdM = clean.match(/工作日[：:]\s*(\d+)/);
  const winM = clean.match(/窗口期[：:]\s*(\d{4})年(\d{1,2})月(\d{1,2})日/);
  if (tblM && winM) {
    const dirWord = tblM[3];
    const tons = parseInt(tblM[4], 10);
    const fcAdjFull = {
      y: parseInt(winM[1], 10),
      m: parseInt(winM[2], 10),
      d: parseInt(winM[3], 10),
    };
    const isMove = tons >= 50;
    return {
      fcAdjFull,
      forecast: {
        dir: isMove ? (dirWord === '下调' ? -1 : 1) : 0,
        rawDir: dirWord === '下调' ? -1 : 1,
        tons,
        low: isMove ? Number((tons * 0.00075).toFixed(2)) : null,
        high: isMove ? Number((tons * 0.0009).toFixed(2)) : null,
        stranded: !isMove,
        source: '金联创',
        obsDate: tblM[1],
        workday: wdM ? parseInt(wdM[1], 10) : null,
      },
    };
  }

  // 2) 旧版段落解析兜底
  const oldM = clean.match(/据金联创测算，截至(\d{1,2}月\d{1,2}日)第([一二三四五六七八九十\d]+)个工作日，参考原油品种均价为[\d.]+美元\/桶，变化率为-?[\d.]+%，影响国内汽柴油标准品零售价(?:应(上调|下调)(\d+)|分别(上调|下调)(\d+)和\d+)元\/吨/);
  if (oldM && winM) {
    const dirWord = oldM[3] || oldM[5];
    const tons = parseInt(oldM[4] || oldM[6], 10);
    const fcAdjFull = {
      y: parseInt(winM[1], 10),
      m: parseInt(winM[2], 10),
      d: parseInt(winM[3], 10),
    };
    const isMove = tons >= 50;
    return {
      fcAdjFull,
      forecast: {
        dir: isMove ? (dirWord === '下调' ? -1 : 1) : 0,
        rawDir: dirWord === '下调' ? -1 : 1,
        tons,
        low: isMove ? Number((tons * 0.00075).toFixed(2)) : null,
        high: isMove ? Number((tons * 0.0009).toFixed(2)) : null,
        stranded: !isMove,
        source: '金联创',
        obsDate: oldM[1],
        workday: null,
      },
    };
  }

  return null;
}

async function fetchEastmoneyFallback(provName, policy) {
  if (!provName) return null;
  const filter = encodeURIComponent(`(CITYNAME="${provName}")`);
  const url = `https://datacenter-web.eastmoney.com/api/data/v1/get?reportName=RPTA_WEB_YJ_JH&columns=CITYNAME,DIM_DATE,V92,V95,V0&filter=${filter}&sortColumns=DIM_DATE&sortTypes=-1&pageSize=1&source=WEB`;
  const resp = await httpGet(url, { 'User-Agent': 'Mozilla/5.0' }, 8, policy);
  if (!resp.ok || !resp.body) return null;
  try {
    const json = JSON.parse(resp.body);
    const row = json && json.result && json.result.data && json.result.data[0];
    if (!row) return null;
    const p92 = typeof row.V92 === 'number' ? row.V92 : null;
    const p95 = typeof row.V95 === 'number' ? row.V95 : null;
    const diesel = typeof row.V0 === 'number' ? row.V0 : null;
    if (p92 == null && p95 == null && diesel == null) return null;
    return {
      prices: { p92, p95, p98: null, diesel },
      regionName: provName,
      source: 'eastmoney',
      dimDate: String(row.DIM_DATE || '').slice(0, 10),
    };
  } catch (_) {
    return null;
  }
}

function fmtPrice(v) {
  return typeof v === 'number' && Number.isFinite(v) ? `¥${v.toFixed(2)}` : '--';
}

function formatRangeText(fc) {
  if (!fc || fc.low == null || fc.high == null) return '';
  const lowStr = fc.low.toFixed(2);
  const highStr = fc.high.toFixed(2);
  return lowStr === highStr ? lowStr : `${lowStr}-${highStr}`;
}

function buildWeeklyBody(prices, tag) {
  const parts = [];
  if (typeof prices.p92 === 'number') parts.push(`92# ${fmtPrice(prices.p92)}`);
  if (typeof prices.p95 === 'number') parts.push(`95# ${fmtPrice(prices.p95)}`);
  if (parts.length === 0) return '';
  return parts.join(' · ') + (tag ? `（${tag}）` : '');
}

function buildAdjustNotice(adjDate, fc) {
  const dateStr = `${adjDate.m}月${adjDate.d}日24时`;
  const rangeStr = formatRangeText(fc);
  const amountParts = [];
  if (fc.tons != null) amountParts.push(`约${fc.tons}元/吨`);
  if (rangeStr) amountParts.push(`${rangeStr}元/升`);
  const amountStr = amountParts.length > 0 ? amountParts.join('（') + (amountParts.length > 1 ? '）' : '') : '';
  const extraStr =
    fc.low != null && fc.high != null
      ? (fc.low === fc.high ? `${(fc.low * 50).toFixed(1)}` : `${(fc.low * 50).toFixed(1)}-${(fc.high * 50).toFixed(1)}`)
      : '';
  const isDown = fc.dir < 0;
  const title = isDown ? '油价要降了' : '油价要涨了';
  let body = `${dateStr}预计${isDown ? '下调' : '上调'}${amountStr}`;
  if (extraStr) {
    body += `，95#加满50L约${isDown ? '省' : '多花'}¥${extraStr}`;
  }
  return { title, body };
}

function formatForecastLine(fc) {
  if (!fc) return '暂无预测';
  const metaBits = [];
  if (fc.obsDate) metaBits.push(fc.obsDate);
  if (fc.workday != null) metaBits.push(`第${fc.workday}日`);
  const meta = metaBits.length > 0 ? ` · ${metaBits.join('')}` : '';

  if (fc.dir > 0) {
    const r = formatRangeText(fc);
    const t = fc.tons != null ? `约+${fc.tons}元/吨` : '';
    return `↑ ${[r ? `${r}元/升` : '', t].filter(Boolean).join(' ')}${meta}`;
  }
  if (fc.dir < 0) {
    const r = formatRangeText(fc);
    const t = fc.tons != null ? `约-${fc.tons}元/吨` : '';
    return `↓ ${[r ? `${r}元/升` : '', t].filter(Boolean).join(' ')}${meta}`;
  }
  if (fc.stranded) {
    if (fc.tons != null) {
      const sign = fc.rawDir < 0 ? '下调' : '上调';
      return `搁浅（${sign}${fc.tons}元/吨${meta}）`;
    }
    return `预计不变${meta}`;
  }
  return '暂无预测';
}

function maybeSendAdjustNotify(regionSlug, notifyEnabled, forceNotify, adjDate, fc, nowMs) {
  if (!notifyEnabled && !forceNotify) return { sent: false, reason: 'disabled' };
  if (!adjDate || !fc) return { sent: false, reason: 'no_data' };
  if (fc.dir === 0 && !forceNotify) return { sent: false, reason: 'stranded_or_flat' };

  const remainMs = adjDate.endMs - nowMs;
  if (!forceNotify && (remainMs <= 0 || remainMs > 3 * 86400000)) {
    return { sent: false, reason: `outside_window(daysLeft=${adjDate.daysLeft})` };
  }

  const sigKey = `${NOTIFY_SIG_PREFIX}${regionSlug}`;
  const sig = `${adjDate.y}-${adjDate.m}-${adjDate.d}|${fc.dir}|${fc.low == null ? '' : fc.low}|${fc.high == null ? '' : fc.high}|${fc.tons == null ? '' : fc.tons}`;
  const lastObj = readJson(sigKey);
  if (!forceNotify && lastObj && lastObj.sig === sig) {
    return { sent: false, reason: 'dedup_same_sig' };
  }

  const effectiveFc = fc.dir === 0 ? Object.assign({}, fc, { dir: fc.rawDir || 1 }) : fc;
  const notice = buildAdjustNotice(adjDate, effectiveFc);
  $notification.post(notice.title, '', notice.body);
  if (!forceNotify) {
    writeJson(sigKey, { sig, updatedAt: nowMs });
  }
  return { sent: true, title: notice.title, body: notice.body, sig };
}

(async () => {
  const args = parseArgs();
  const mode = String(args.MODE || 'panel').trim().toLowerCase();
  const regionInput = String(args.OIL_REGION || args.region || '').trim();
  const regionSlug = resolveRegion(regionInput);
  const policy = String(args.OIL_POLICY || DEFAULT_POLICY).trim() || DEFAULT_POLICY;
  const notifyEnabled = isTrue(args.OIL_NOTIFY, true);
  const notifyOnError = isTrue(args.NOTIFY_ON_ERROR, true);
  const weeklyNotifyEnabled = isTrue(args.WEEKLY_NOTIFY, true);
  const forceNotify = isTrue(args.FORCE_NOTIFY, false);
  const customTitle = String(args.OIL_TITLE || '').trim();

  let finished = false;
  function doneOnce(payload) {
    if (finished) return;
    finished = true;
    clearTimeout(guardTimer);
    if (mode === 'panel') {
      $done(payload || { title: customTitle || '油价', content: '暂无数据', icon: 'fuelpump.fill', 'icon-color': '#FF9F0A' });
    } else {
      $done();
    }
  }
  const guardTimer = setTimeout(() => {
    console.log('[oil-widget] timeout guard triggered');
    if (mode === 'panel') {
      doneOnce({ title: customTitle || '油价', content: '请求超时，请稍后重试', icon: 'fuelpump.fill', 'icon-color': '#FF3B30' });
    } else {
      doneOnce();
    }
  }, GLOBAL_BUDGET_MS);

  try {
    if (mode === 'weekly' && !weeklyNotifyEnabled) {
      console.log('[oil-widget] weekly notification disabled');
      doneOnce();
      return;
    }
    if (!regionSlug) {
      const msg = `无法识别城市：${regionInput}`;
      console.log(`[oil-widget] ${msg}`);
      if (mode === 'panel') {
        doneOnce({ title: customTitle || '油价配置有误', content: `${msg}\n示例：广东-深圳、海口、北京`, icon: 'exclamationmark.triangle.fill', 'icon-color': '#FF3B30' });
      } else {
        if (notifyOnError) $notification.post('油价配置有误', '', msg);
        doneOnce();
      }
      return;
    }

    const cacheKey = `${CACHE_PREFIX}${regionSlug}`;
    const cached = readJson(cacheKey);
    const hasCache = !!(cached && cached.prices && (cached.prices.p92 != null || cached.prices.p95 != null));

    let prices = hasCache ? cached.prices : { p92: null, p95: null, p98: null, diesel: null };
    let regionName = hasCache ? (cached.regionName || '') : '';
    let nextAdj = hasCache ? (cached.nextAdj || null) : null;
    let forecast = hasCache ? (cached.forecast || null) : null;
    let dataTag = '';
    let fetchErr = '';

    // 1. 拉取主数据源（汽油价格网）
    const primaryUrl = `http://m.qiyoujiage.com/${regionSlug}.shtml`;
    const resp = await httpGet(
      primaryUrl,
      {
        Referer: 'http://m.qiyoujiage.com/',
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
      },
      HTTP_TIMEOUT_SEC,
      policy
    );

    if (resp.ok && resp.body) {
      const parsed = parseQiyoujiageHtml(resp.body);
      if (parsed.priceCount >= 2) {
        prices = parsed.prices;
        regionName = parsed.regionName || regionName;
        nextAdj = parsed.nextAdj || nextAdj;
        forecast = parsed.forecast || null;
        dataTag = '';
        writeJson(cacheKey, {
          prices,
          regionName,
          nextAdj,
          forecast,
          updatedAt: Date.now(),
        });
      } else {
        fetchErr = '页面解析失败';
      }
    } else {
      fetchErr = resp.error || `HTTP ${resp.status}`;
    }

    // 2. 主源失败且无缓存时，使用东方财富省份基准价兜底（仅价格，不含预测）
    if (fetchErr && !hasCache) {
      const provName = getProvinceNameFromSlug(regionSlug);
      const fb = await fetchEastmoneyFallback(provName, policy);
      if (fb) {
        prices = fb.prices;
        regionName = regionName || fb.regionName;
        dataTag = '参考';
        forecast = null;
        nextAdj = null;
        fetchErr = '';
      }
    } else if (fetchErr && hasCache) {
      dataTag = '缓存';
    }

    // 3. 面板或调价检查模式下拉取金联创最新工作日测算（weekly 模式仅需 92/95 油价，跳过大页面加快速度）
    let fcAdjFull = null;
    if (mode !== 'weekly') {
      const jlcResp = await httpGet(
        'https://oil.315i.com/chengpy.html',
        { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
        JLC_TIMEOUT_SEC,
        policy
      );
      if (jlcResp.ok && jlcResp.body) {
        const jlc = parseJlcHtml(jlcResp.body);
        if (jlc) {
          fcAdjFull = jlc.fcAdjFull;
          nextAdj = { month: jlc.fcAdjFull.m, day: jlc.fcAdjFull.d };
          forecast = jlc.forecast;
        }
      }
    }

    const nowMs = Date.now();
    const adjDate = computeNextAdjDate(nextAdj, fcAdjFull, nowMs);
    const place = regionName || regionInput || '油价';
    const hasAnyPrice = prices.p92 != null || prices.p95 != null || prices.p98 != null || prices.diesel != null;

    if (!hasAnyPrice) {
      const errText = fetchErr || '暂无油价数据';
      console.log(`[oil-widget] mode=${mode} slug=${regionSlug} FAILED: ${errText}`);
      if (mode === 'panel') {
        doneOnce({
          title: customTitle || `${place}油价`,
          content: `获取失败：${errText}`,
          icon: 'exclamationmark.triangle.fill',
          'icon-color': '#FF3B30',
        });
      } else if (mode === 'weekly' && notifyOnError) {
        $notification.post(`${place}油价`, '', `获取失败：${errText}`);
        doneOnce();
      } else {
        doneOnce();
      }
      return;
    }

    // 周通知模式：极简一行
    if (mode === 'weekly') {
      const title = customTitle || `${place}油价`;
      const body = buildWeeklyBody(prices, dataTag);
      if (body) {
        $notification.post(title, '', body);
        console.log(`[oil-widget] weekly sent: ${title} | ${body}`);
      } else if (notifyOnError) {
        $notification.post(title, '', '暂无 92/95 号油价数据');
        console.log(`[oil-widget] weekly missing 92/95`);
      }
      doneOnce();
      return;
    }

    // 检查调价通知（adjust 模式 + panel 模式都会执行去重检查）
    const notifyRes = maybeSendAdjustNotify(regionSlug, notifyEnabled, forceNotify, adjDate, forecast, nowMs);
    console.log(`[oil-widget] mode=${mode} slug=${regionSlug} place=${place} 92=${prices.p92} 95=${prices.p95} 98=${prices.p98} 0=${prices.diesel} tag=${dataTag || 'live'} notify=${JSON.stringify(notifyRes)}`);

    if (mode === 'adjust') {
      doneOnce();
      return;
    }

    // Panel 模式输出
    const lines = [];
    const row1 = [];
    if (prices.p92 != null) row1.push(`92# ${fmtPrice(prices.p92)}`);
    if (prices.p95 != null) row1.push(`95# ${fmtPrice(prices.p95)}`);
    if (row1.length) lines.push(row1.join('   '));

    const row2 = [];
    if (prices.p98 != null) row2.push(`98# ${fmtPrice(prices.p98)}`);
    if (prices.diesel != null) row2.push(`0#  ${fmtPrice(prices.diesel)}`);
    if (row2.length) lines.push(row2.join('   '));

    if (adjDate) {
      let countStr = '';
      if (adjDate.daysLeft > 1) countStr = `（${adjDate.daysLeft}天后）`;
      else if (adjDate.daysLeft === 1) countStr = '（明天24时）';
      else if (adjDate.daysLeft === 0) countStr = '（今晚24时）';
      lines.push(`调价：${adjDate.m}月${adjDate.d}日24时${countStr}`);
    }
    if (forecast) {
      lines.push(`预测：${formatForecastLine(forecast)}`);
    } else if (dataTag === '参考') {
      lines.push('提示：主源暂不可用，显示省份基准价');
    }

    const titleSuffix = dataTag ? `（${dataTag}）` : '';
    let iconColor = '#FF9F0A';
    if (forecast && forecast.dir > 0) iconColor = '#FF3B30';
    else if (forecast && forecast.dir < 0) iconColor = '#30D158';

    doneOnce({
      title: customTitle || `${place}实时油价${titleSuffix}`,
      content: lines.join('\n'),
      icon: 'fuelpump.fill',
      'icon-color': iconColor,
    });
  } catch (e) {
    const errText = e && e.message ? e.message : String(e);
    console.log(`[oil-widget] exception: ${errText}`);
    if (mode === 'panel') {
      doneOnce({
        title: customTitle || '油价',
        content: `运行异常：${errText}`,
        icon: 'exclamationmark.triangle.fill',
        'icon-color': '#FF3B30',
      });
    } else {
      doneOnce();
    }
  }
})();
