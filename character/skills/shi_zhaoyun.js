import { lib, game, ui, get } from "noname";

/** @type { importCharacterConfig['skill'] } */

// 内置觉醒动画定义（不依赖翻译文件）
Object.assign(lib.translate, {
    shi_wuyi_awaken1: "武翊·壹",
    shi_wuyi_awaken1_info: "每回合限一次，你可以视为使用一张【杀】或【闪】。",
    shi_wuyi_awaken2: "武翊·贰",
    shi_wuyi_awaken2_info: "你使用基本牌无次数限制。",
    shi_wuyi_awaken3: "武翊·叁",
    shi_wuyi_awaken3_info: "你使用基本牌无距离限制。",
    shi_wuyi_awaken4: "武翊·肆",
    shi_wuyi_awaken4_info: "你的手牌数固定为4。",
});

// 动态描述（根据 animated 显示解锁状态）
lib.dynamicTranslate.shi_wuyi = function (player) {
    const animated = player.storage?.shi_wuyi?.animated || 0;
    const layers = [
        "1，每回合限一次，你可以视为使用一张【杀】或【闪】",
        "2，你使用基本牌无次数限制",
        "3，你使用基本牌无距离限制",
        "4，你的手牌数固定为4"
    ];

    let info = "锁定技，本局游戏中，若你从手牌使用或打出过的基本牌牌名数与累计受到的伤害值之和不小于：";
    layers.forEach((text, i) => {
        if (animated >= i + 1) {
            info += text + "；";
        } else {
            info += `<span style="text-decoration: line-through;">${text}</span>；`;
        }
    });
    return info.slice(0, -1) + "。";
};

export const skills = {
    // ---------- 武翊 ----------
    shi_wuyi: {
        audio: "ext:谋定天下/audio/skill:6",
        locked: true,
        forced: true,
        popup: false,

        init(player, skill) {
            if (player.storage[skill] && Array.isArray(player.storage[skill].names)) return;
            player.storage[skill] = {
                names: [],
                damage: 0,
                animated: 0,
                usedThisTurn: false,
            };
        },
        onremove(player, skill) {
            delete player.storage[skill];
        },

        getLen(player) {
            const data = player.storage.shi_wuyi;
            if (!data) return 0;
            return Math.min(data.names.length + data.damage, 4);
        },

        trigger: { player: ["useCard", "respond", "damageEnd"] },
        filter(event, player) {
            if (event.name === "damage") return event.num > 0;
            const card = event.card;
            if (!card || get.type(card) !== "basic") return false;
            if (event.skill === "shi_wuyi_1_backup") return true;
            const cards = event.cards?.length ? event.cards : [card];
            return cards.some(c => player.hasCard(c, "h") || player.getHistory("lose", evt => evt.hs?.includes(c)).length > 0);
        },
        async content(event, trigger, player) {
            const data = player.storage.shi_wuyi;
            if (!data) return;
            if (trigger.name === "damage") {
                data.damage += trigger.num;
            } else {
                const name = get.name(trigger.card);
                if (!data.names.includes(name)) data.names.push(name);
            }
        },

        group: ["shi_wuyi_1", "shi_wuyi_2", "shi_wuyi_3", "shi_wuyi_4", "shi_wuyi_reset", "shi_wuyi_awaken"],

        subSkill: {
            reset: {
                audio: "shi_wuyi", charlotte: true, forced: true, popup: false,
                trigger: { global: "phaseBegin" },
                async content(event, trigger, player) {
                    if (player.storage.shi_wuyi) {
                        player.storage.shi_wuyi.usedThisTurn = false;
                    }
                },
            },

            1: {
                audio: "shi_wuyi", charlotte: true,
                enable: ["chooseToUse", "chooseToRespond"],
                filter(event, player) {
                    if ((player.storage.shi_wuyi?.animated || 0) < 1) return false;
                    if (player.storage.shi_wuyi?.usedThisTurn) return false;
                    if (event.type === "wuxie") return false;
                    return ["sha", "shan"].some(name => event.filterCard({ name, isCard: true }, player, event));
                },
                chooseButton: {
                    dialog(event, player) {
                        const vcards = [];
                        for (const name of ["sha", "shan"]) {
                            if (event.filterCard({ name, isCard: true }, player, event)) {
                                vcards.push(["基本", "", name]);
                            }
                        }
                        return ui.create.dialog("武翊", [vcards, "vcard"], "hidden");
                    },
                    backup(links, player) {
                        return {
                            filterCard: () => false,
                            selectCard: -1,
                            viewAs: { name: links[0][2], isCard: true },
                            popname: true,
                            async precontent(event, trigger, player) {
                                player.logSkill("shi_wuyi_1");
                                player.storage.shi_wuyi.usedThisTurn = true;
                            }
                        };
                    },
                    prompt(links, player) {
                        return "武翊：视为使用一张【" + get.translation(links[0][2]) + "】";
                    }
                },
                ai: {
                    order: 3, result: { player: 1 },
                    respondSha: true, respondShan: true,
                    skillTagFilter(player, tag, arg) {
                        return !player.storage.shi_wuyi?.usedThisTurn;
                    }
                }
            },

            2: {
                audio: "shi_wuyi", charlotte: true,
                mod: { cardUsable(card, player, num) { if ((player.storage.shi_wuyi?.animated || 0) >= 2 && get.type(card) === "basic") return Infinity; } },
            },
            3: {
                audio: "shi_wuyi", charlotte: true,
                mod: { targetInRange(card, player) { if ((player.storage.shi_wuyi?.animated || 0) >= 3 && get.type(card) === "basic") return true; } },
            },
            4: {
                audio: "shi_wuyi", charlotte: true, forced: true, silent: true, popup: false,
                trigger: { player: ["gainAfter", "loseAfter", "useCardAfter", "respondAfter", "phaseBegin", "phaseEnd"] },
                filter(event, player) {
                    if ((player.storage.shi_wuyi?.animated || 0) < 4 || player._shi_wuyi_refilling) return false;
                    return player.countCards("h") !== 4;
                },
                async content(event, trigger, player) {
                    if (player._shi_wuyi_refilling) return;
                    player._shi_wuyi_refilling = true;
                    try {
                        while (player.countCards("h") !== 4) {
                            const num = player.countCards("h");
                            if (num < 4) await player.draw(4 - num);
                            else await player.chooseToDiscard("h", num - 4, true);
                            if (player.countCards("h") === num) break;
                        }
                    } finally { delete player._shi_wuyi_refilling; }
                },
            },

            awaken: {
                audio: "shi_wuyi", charlotte: true, forced: true, 
                trigger: { player: ["useCardAfter", "respondAfter", "damageEnd"] },
                filter(event, player) {
                    const currentLen = lib.skill.shi_wuyi.getLen(player);
                    return currentLen > (player.storage.shi_wuyi?.animated || 0);
                },
                async content(event, trigger, player) {
                    const currentLen = lib.skill.shi_wuyi.getLen(player);

                    let color = "metal";
                    if (currentLen === 2) color = "water";
                    if (currentLen === 3) color = "thunder";
                    if (currentLen === 4) color = "fire";

                    // 1. 先播放动画
                    player.trySkillAnimate("shi_wuyi_awaken" + currentLen, "shi_wuyi_awaken" + currentLen, player.checkShow("shi_wuyi_awaken" + currentLen));
                    await game.delayx(1.6);

                    // 2. 动画播放完才真正解锁技能效果
                    player.storage.shi_wuyi.animated = currentLen;
                    player.markSkill("shi_wuyi");

                    // ★ 3. 如果此次觉醒达到了第4层，立即执行一次恒4检查
                    if (currentLen >= 4) {
                        const player4 = player;
                        if (!player4._shi_wuyi_refilling && player4.countCards("h") !== 4) {
                            player4._shi_wuyi_refilling = true;
                            try {
                                while (player4.countCards("h") !== 4) {
                                    const num = player4.countCards("h");
                                    if (num < 4) await player4.draw(4 - num);
                                    else await player4.chooseToDiscard("h", num - 4, true);
                                    if (player4.countCards("h") === num) break;
                                }
                            } finally { delete player4._shi_wuyi_refilling; }
                        }
                    }
                }
            },
            awaken1: { audio: "shi_wuyi", charlotte: true, skillAnimation: true, animationColor: "metal" },
            awaken2: { audio: "shi_wuyi", charlotte: true, skillAnimation: true, animationColor: "water" },
            awaken3: { audio: "shi_wuyi", charlotte: true, skillAnimation: true, animationColor: "thunder" },
            awaken4: { audio: "shi_wuyi", charlotte: true, skillAnimation: true, animationColor: "fire" },
        },
    },

    // ---------- 摧锋 ----------
    shi_cuifeng: {
        audio: "ext:谋定天下/audio/skill:5",
        trigger: { global: "phaseEnd" },
        filter(event, player) {
            if (event.player === player || event.player.isDead()) return false;
            const card = new lib.element.VCard({ name: "juedou", isCard: true });
            return player.canUse(card, event.player, false);
        },
        check(event, player) {
            const card = new lib.element.VCard({ name: "juedou", isCard: true });
            return get.effect(event.player, card, player, player) > 0;
        },
        logTarget: "player",
        prompt(event, player) { return "摧锋：是否对" + get.translation(event.player) + "视为使用一张【决斗】？"; },
        group: ["shi_cuifeng_duel"],
        async content(event, trigger, player) {
            const target = trigger.player;
            // ★ X = 本回合所有角色 使用 + 打出【杀】的次数
            let x = 0;
            game.players.forEach(current => {
                if (typeof current.getHistory !== "function") return;
                x += current.getHistory("useCard", evt => evt.card && get.name(evt.card) === "sha").length;
                x += current.getHistory("respond", evt => evt.card && get.name(evt.card) === "sha").length;
            });
            game.log(player, "摧锋的 X 为", "#g" + x);
            
            // ★ 只写 X，不 addTempSkill、不 removeSkill，让 group 常驻子技能自己生效
            player.storage.shi_cuifeng_duel = x;
            const card = new lib.element.VCard({ name: "juedou", isCard: true });
            await player.useCard(card, target);
        },
        subSkill: {
            duel: {
                audio: "shi_cuifeng", charlotte: true, forced: true, silent: true, popup: false,
                // 只有当 X 存在时，此【决斗】不能被无懈
                mod: {
                    wuxieRespondable(card, player) {
                        if (card && get.name(card) === "juedou" && player.storage.shi_cuifeng_duel !== undefined) return false;
                    }
                },
                trigger: { source: "damageBegin1", player: "useCardAfter" },
                filter(event, player) {
                    if (player.storage.shi_cuifeng_duel === undefined) return false;
                    // 只响应摧锋产生的【决斗】
                    return event.card && get.name(event.card) === "juedou";
                },
                async content(event, trigger, player) {
                    if (trigger.name === "damage") {
                        // 造成伤害：加 X
                        const x = player.storage.shi_cuifeng_duel || 0;
                        game.log(player, "摧锋加伤", "#g+X=" + x);
                        trigger.num += x;
                    } else if (trigger.name === "useCard" && trigger.card && get.name(trigger.card) === "juedou") {
                        // 这张决斗彻底结算完，才清理 X
                        delete player.storage.shi_cuifeng_duel;
                    }
                },
            },
        },
        ai: { order: 8 },
    },
};