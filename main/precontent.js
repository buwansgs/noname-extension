import { lib } from "noname";

export async function precontent(config, pack) {
	lib.translate.moudingtianxia_character_config = "自制武将";
	if (lib.namePrefix) {
		lib.namePrefix.set("烬", { color: "#ffcc00", nature: "fire" });
		lib.namePrefix.set("骁", { color: "#7ec4ff", nature: "watermm" });
		lib.namePrefix.set("势", { color: "#b44aff", nature: "thunder" });
	}
}

