import { lib, game } from "noname";
import "../character/index.js"; // 在这里导入，触发 character/index.js 里的 game.import 注册逻辑

export function content(config, pack) {
    // 武将、技能、翻译的注册已经在 character/index.js 中通过 game.import 完成
    // 这里保留空函数或只做一些日志输出
    // console.log("[谋定天下] 扩展内容加载完毕！");
}