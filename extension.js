import { lib } from "noname";
import { content } from "./main/content.js";
import { precontent } from "./main/precontent.js";

// 读取扩展信息
const extensionInfo = await lib.init.promises.json(`${lib.assetURL}extension/谋定天下/info.json`);

const extensionPackage = {
	name: "自制武将",
	config: {},
	content,
	help: {},
	precontent,
	package: {},
};

// 将 info.json 中的信息（除 name 外）挂载到 package 字段
Object.keys(extensionInfo)
	.filter(key => key !== "name")
	.forEach(key => {
		extensionPackage.package[key] = extensionInfo[key];
	});

export let type = "extension";
export default extensionPackage;
