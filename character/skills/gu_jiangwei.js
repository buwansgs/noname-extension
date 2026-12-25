import { lib, game, ui, get } from "noname";

/** @type { importCharacterConfig['skill'] } */

export const skills = {
    // ---------- 孤·姜维 ----------
    gu_zhiji: {
        audio: "ext:谋定天下/audio/skill:1",
        locked: true,
        forced: true,
        trigger: { global: "damageEnd" },
        filter(event, player) {
            return true;
        },
        logTarget: "player",
        async content(event, trigger, player) {
            const num = trigger.player === player ? 2 : 1;
            const cards = get.bottomCards(num, true);
            if (!cards.length) {
                game.log(player, "试图从牌堆底摸牌，但牌堆已空");
                return;
            }
            await player.gain(cards, "draw");
            game.log(player, "从牌堆底获得了", cards);
        },
        ai: {
            threaten: 0.8,
        },
    },
    gu_qingtian: {
        audio: "ext:谋定天下/audio/skill:2",
        zhuanhuanji: true,
        enable: "phaseUse",
        usable: 1,
        skillAnimation: true,
        animationColor: "water",
        mark: true,
        marktext: "☯",
        intro: {
            content(storage) {
                if (!storage) {
                    return "转换技，出牌阶段限一次。阳：你可以将两张牌按任意顺序置于牌堆顶，然后对一名其他角色造成1点伤害；若这两张牌花色相同，此伤害改为2点。";
                }
                return "转换技，出牌阶段限一次。阴：你可以从牌堆底摸两张牌，将一张手牌置于牌堆顶，然后令一名其他角色对你造成1点伤害。";
            },
        },
        zhuanhuanji(player, skill) {
            player.storage[skill] = !player.storage[skill];
            const isYin = player.storage[skill];
            const skinName = isYin ? "gu_jiangwei_shadow" : "gu_jiangwei";
            const imgUrl = `${lib.assetURL}extension/谋定天下/image/character/${skinName}.jpg`;

            // 1. 改 player.skin.name（武将卡小头像用）
            player.skin ??= {};
            player.skin.name = skinName;

            // 2. 改 lib.character.gu_jiangwei.img（技能大立绘用）
            game.broadcastAll((imgUrl) => {
                if (!lib.character.gu_jiangwei) lib.character.gu_jiangwei = {};
                lib.character.gu_jiangwei.img = imgUrl;
            }, imgUrl);

            // 3. 改头像 CSS（含阴阳视觉区分）
            game.broadcastAll((player, imgUrl, isYin) => {
                const avatar = player.node?.avatar;
                if (!avatar) return;
                avatar.style.backgroundImage = `url("${imgUrl}")`;
                avatar.style.backgroundSize = "cover";
                avatar.style.backgroundPosition = "50% 50%";
                avatar.style.backgroundRepeat = "no-repeat";
                avatar.style.transition = "box-shadow 0.6s ease";

                if (isYin) {
                    avatar.style.boxShadow =
                        "0 0 16px 4px rgba(120, 180, 255, 0.85), 0 0 32px 12px rgba(80, 140, 240, 0.45)";
                } else {
                    avatar.style.boxShadow =
                        "0 0 16px 4px rgba(220, 60, 60, 0.85), 0 0 32px 12px rgba(180, 30, 40, 0.45)";
                }
            }, player, imgUrl, isYin);
        },
        filter(event, player) {
            if (!player.storage.gu_qingtian) {
                return player.countCards("he") >= 2 && game.hasPlayer(target => target !== player);
            }
            return (
                ui.cardPile.childNodes.length >= 2 &&
                player.countCards("h") >= 1 &&
                game.hasPlayer(target => target !== player)
            );
        },
        async content(event, trigger, player) {
            const isYin = player.storage.gu_qingtian;
            player.changeZhuanhuanji("gu_qingtian");

            if (!isYin) {
                // ============ 阳 ============
                const next = player.chooseToMove("擎天：将两张牌按任意顺序置于牌堆顶", true);
                next.set("list", [
                    ["牌堆顶", []],
                    ["你的牌", player.getCards("he")],
                ]);
                next.set("filterMove", (from, to, moved) => {
                    if (typeof to !== "number") return true;
                    if (to === 0) return moved[0].length < 2;
                    return true;
                });
                next.set("filterOk", moved => moved[0].length === 2);
                next.set("processAI", list => {
                    const allCards = list[1][1].slice(0);
                    const bySuit = {};
                    for (const card of allCards) {
                        const suit = get.suit(card);
                        (bySuit[suit] ??= []).push(card);
                    }
                    let top = [];
                    for (const suit in bySuit) {
                        if (bySuit[suit].length >= 2) {
                            top = bySuit[suit].slice(0, 2).sort((a, b) => get.value(a) - get.value(b));
                            break;
                        }
                    }
                    if (!top.length) {
                        allCards.sort((a, b) => get.value(a) - get.value(b));
                        top = allCards.slice(0, 2);
                    }
                    const remaining = list[1][1].filter(c => !top.includes(c));
                    return [top, remaining];
                });
                next.set("dialog", [
                    dialog => {
                        dialog.classList.add("fullwidth");
                        dialog.style.setProperty("height", "75vh", "important");
                        dialog.style.setProperty("max-height", "75vh", "important");
                        dialog.style.setProperty("top", "12.5vh", "important");
                    },
                    "handle",
                ]);
                const result = await next.forResult();
                if (!result?.bool || !result.moved?.[0] || result.moved[0].length < 2) {
                    return;
                }
                const topCards = result.moved[0];
                const sameSuit = get.suit(topCards[0]) === get.suit(topCards[1]);

                await player.lose(topCards.slice().reverse(), ui.cardPile, "insert");
                game.log(player, "将", topCards, "置于了牌堆顶");

                const damage = sameSuit ? 2 : 1;
                const targetResult = await player
                    .chooseTarget(`擎天：对一名其他角色造成${damage}点伤害`, lib.filter.notMe, true)
                    .set("ai", target => get.damageEffect(target, player, player))
                    .forResult();
                if (targetResult?.bool && targetResult.targets.length) {
                    const target = targetResult.targets[0];
                    player.line(target);
                    await game.delayx();
                    await target.damage(damage, player);
                }
            } else {
                // ============ 阴 ============
                const bottomCards = get.bottomCards(2, true);
                if (bottomCards.length) {
                    await player.gain(bottomCards, "draw");
                    game.log(player, "从牌堆底获得了", bottomCards);
                }
                if (player.countCards("h") > 0) {
                    const result = await player
                        .chooseCard("h", true, "擎天：选择一张手牌置于牌堆顶")
                        .set("ai", card => 1 - get.value(card))
                        .forResult();
                    if (result?.bool && result.cards.length) {
                        await player.lose(result.cards, ui.cardPile, "insert");
                        game.log(player, "将", result.cards, "置于了牌堆顶");
                    }
                }
                const targetResult = await player
                    .chooseTarget("擎天：令一名其他角色对你造成1点伤害", lib.filter.notMe, true)
                    .set("ai", target => -get.attitude(player, target))
                    .forResult();
                if (targetResult?.bool && targetResult.targets.length) {
                    const target = targetResult.targets[0];
                    player.line(target);
                    await game.delayx();
                    await player.damage(1, target);
                }
            }
        },
        ai: {
            order: 7,
            result: { player: 1 },
        },
        // ★ 新增：游戏开始时初始化光晕
        group: ["gu_qingtian_init"],
        subSkill: {
            init: {
                audio: false,
                forced: true,
                silent: true,
                popup: false,
                trigger: { global: "phaseBefore", player: "enterGame" },
                filter(event, player) {
                    return event.name != "phase" || game.phaseNumber == 0;
                },
                async content(event, trigger, player) {
                    // 延迟一点点，确保头像节点已经挂载
                    await game.delay(0.3);
                    if (!player.isIn()) return;
                    
                    const isYin = !!player.storage.gu_qingtian;
                    const skinName = isYin ? "gu_jiangwei_shadow" : "gu_jiangwei";
                    const imgUrl = `${lib.assetURL}extension/谋定天下/image/character/${skinName}.jpg`;
                    
                    game.broadcastAll((player, imgUrl, isYin) => {
                        const avatar = player.node?.avatar;
                        if (!avatar) return;
                        avatar.style.backgroundImage = `url("${imgUrl}")`;
                        avatar.style.backgroundSize = "cover";
                        avatar.style.backgroundPosition = "50% 50%";
                        avatar.style.backgroundRepeat = "no-repeat";
                        avatar.style.transition = "box-shadow 0.6s ease";
                        if (isYin) {
                            avatar.style.boxShadow =
                                "0 0 16px 4px rgba(120, 180, 255, 0.85), 0 0 32px 12px rgba(80, 140, 240, 0.45)";
                        } else {
                            avatar.style.boxShadow =
                                "0 0 16px 4px rgba(220, 60, 60, 0.85), 0 0 32px 12px rgba(180, 30, 40, 0.45)";
                        }
                    }, player, imgUrl, isYin);
                },
            },
        },
    },
    gu_guyong: {
        audio: "ext:谋定天下/audio/skill:1",
        trigger: { player: "useCard2" },
        filter(event, player) {
            return event.card?.name === "sha";
        },
        async cost(event, trigger, player) {
            const result = await player
                .chooseBool(
                    "孤勇：是否进行判定？",
                    `若判定牌与${get.translation(trigger.card)}花色<b>相同</b>，此【杀】不计入次数限制、不可被响应且伤害+1；若<b>颜色相同</b>，此【杀】不计入次数限制且不可被响应；若<b>颜色不同</b>，此【杀】不可被响应。`
                )
                .set("ai", () => {
                    const targets = trigger.targets ?? [];
                    return targets.some(t => get.effect(t, trigger.card, player, player) > 0);
                })
                .forResult();
            if (result?.bool) {
                event.result = { bool: true };
            }
        },
        async content(event, trigger, player) {
            const result = await player.judge().forResult();
            const judgeCard = result?.card;
            if (!judgeCard) return;

            const sameSuit = get.suit(judgeCard) === get.suit(trigger.card);
            const sameColor = get.color(judgeCard) === get.color(trigger.card);

            trigger.directHit.addArray(game.players);

            if (sameSuit) {
                player.popup("洗具", "wood");
                game.log(trigger.card, "不计入次数限制，不可被响应，伤害+1");

                if (trigger.addCount !== false) {
                    trigger.addCount = false;
                    const stat = player.getStat().card;
                    const name = trigger.card.name;
                    if (typeof stat[name] === "number" && stat[name] > 0) {
                        stat[name]--;
                    }
                }
                trigger.baseDamage ??= 1;
                trigger.baseDamage++;
            } else if (sameColor) {
                player.popup("洗具", "wood");
                game.log(trigger.card, "不计入次数限制，不可被响应");

                if (trigger.addCount !== false) {
                    trigger.addCount = false;
                    const stat = player.getStat().card;
                    const name = trigger.card.name;
                    if (typeof stat[name] === "number" && stat[name] > 0) {
                        stat[name]--;
                    }
                }
            } else {
                player.popup("杯具", "fire");
                game.log(trigger.card, "不可被响应");
            }
        },
        ai: {
            effect: {
                player(card) {
                    if (card?.name === "sha") {
                        return [1, 0.4];
                    }
                },
            },
        },
    },
    gu_xinghan: {
        audio: "ext:谋定天下/audio/skill:2",
        locked: true,
        forced: true,
        mark: true,
        marktext: "兴",
        intro: {
            content: "mark",
        },
        trigger: { player: "judgeAfter" },
        filter(event, player) {
            const card = event.result?.card;
            return get.color(card) === "red";
        },
        async content(event, trigger, player) {
            player.addMark("gu_xinghan", 1, false);
            game.log(player, "获得了1枚「兴」标记");
        },
        mod: {
            maxHandcard(player, num) {
                return num + player.countMark("gu_xinghan");
            },
        },
        group: ["gu_xinghan_init", "gu_xinghan_save"],
        subSkill: {
            init: {
                audio: ["gu_xinghan", 2],   // ← 引用父技能音频
                forced: true,
                locked: false,
                trigger: { global: "phaseBefore", player: "enterGame" },
                filter(event, player) {
                    return event.name != "phase" || game.phaseNumber == 0;
                },
                async content(event, trigger, player) {
                    player.addMark("gu_xinghan", 3, false);
                    game.log(player, "开局获得了3枚「兴」标记");
                },
            },
            save: {
                audio: ["gu_xinghan", 2],   // ← 引用父技能音频
                logTarget: "player",
                trigger: { global: "dying" },
                filter(event, player) {
                    if (player.countMark("gu_xinghan") <= 0) return false;
                    return event.player.group === "shu" || event.player === player;
                },
                async cost(event, trigger, player) {
                    const target = trigger.player;
                    const isSelf = target === player;
                    const marks = player.countMark("gu_xinghan");
                    const prompt = isSelf
                        ? "兴汉：是否移去1枚「兴」标记，将体力回复至2点？"
                        : `兴汉：是否移去1枚「兴」标记，将${get.translation(target)}的体力回复至1点？`;
                    const result = await player
                        .chooseBool(prompt, `当前「兴」：${marks}枚`)
                        .set("ai", () => {
                            if (isSelf) return true;
                            if (marks <= 1) return false;
                            return get.attitude(player, target) > 0;
                        })
                        .forResult();
                    if (result.bool) {
                        event.result = { bool: true };
                    }
                },
                async content(event, trigger, player) {
                    const target = trigger.player;
                    player.removeMark("gu_xinghan", 1, false);
                    if (target === player) {
                        game.log(player, "移去了1枚「兴」标记，将体力回复至2点");
                        await player.recoverTo(2);
                    } else {
                        game.log(player, "移去了1枚「兴」标记，将", target, "的体力回复至1点");
                        await target.recoverTo(1);
                    }
                },
            },
        },
        ai: {
            threaten: 0.8,
            effect: {
                target(card, player, target) {
                    if (!get.tag(card, "damage")) return;
                    const marks = target.countMark("gu_xinghan");
                    if (marks > 3) return [1, -0.8];
                    if (marks > 0) return [1, -0.4];
                    return [1, 0];
                },
            },
        },
    },
};