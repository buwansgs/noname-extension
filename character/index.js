import { lib, game } from "noname";
import characters from "./character.js";
import skills from "./skills/index.js";
import translates from "./translates/index.js";
import voices from "./voice.js";

game.import("character", function () {
	return {
		name: "moudingtianxia",
		connect: true,
		character: { ...characters },
		skill: { ...skills },
		translate: { ...translates, ...voices },
	};
});

lib.characterTitle ??= {};
lib.characterTitle.gu_jiangwei = "孤星继汉";
lib.characterTitle.xiao_zhaoyun = "常山虎骑";
lib.characterTitle.shi_zhaoyun = "虎威将军";

lib.arenaReady.push(function () {
	const ids = ["gu_jiangwei", "xiao_zhaoyun", "shi_zhaoyun"];
	for (const list of [lib.rank?.s, lib.rank?.rarity?.legend]) {
		if (Array.isArray(list)) {
			for (const id of ids) if (!list.includes(id)) list.push(id);
		}
	}
});
