/** @type { importCharacterConfig['character'] } */

const characters = {
	jie_zhugezhan: {
		char: "jie_zhugezhan",
		sex: "male",
		group: "shu",
		hp: 4,
		skills: ["jie_zhugezhan_zuilun", "jie_zhugezhan_fuyin"],
	},
    // ========================================
    // 烬·姜维
    // ========================================
    gu_jiangwei: {
        char: "gu_jiangwei",
        sex: "male",
        group: "shu",
        hp: 4,
        skills: [
            "gu_zhiji",
            "gu_qingtian",
            "gu_guyong",
            "gu_xinghan",
        ],
        dieAudios: [
            "ext:谋定天下/audio/die/gu_jiangwei.mp3",
            "ext:谋定天下/audio/die/gu_jiangwei_shadow.mp3",
        ],
    },
    xiao_zhaoyun: {
        char: "xiao_zhaoyun",
        sex: "male",
        group: "shu",
        hp: 4,
        skills: [
            "xiao_chongzhen",
            "xiao_yiwei",
            "xiao_youlong",
        ],
        dieAudios: [
            "ext:谋定天下/audio/die/xiao_zhaoyun.mp3",
        ],
    },
    shi_zhaoyun: {
        char: "shi_zhaoyun",
        sex: "male",
        group: "shu",
        hp: 4,
        skills: [
            "shi_wuyi",
            "shi_cuifeng",
        ],
        dieAudios: ["ext:谋定天下/audio/die/shi_zhaoyun.mp3"],
    },
};

// ==============================
// 武将头像
// ==============================

for (let i in characters) {
	characters[i].img ??=
		"extension/谋定天下/image/character/" +
		i +
		".jpg";
}

export default characters;



