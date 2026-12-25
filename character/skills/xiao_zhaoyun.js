import { lib, game, ui, get } from "noname";

/** @type { importCharacterConfig['skill'] } */

export const skills = {
    // ---------- 冲阵 ----------
    xiao_chongzhen: {
        audio: "ext:谋定天下/audio/skill:2",
        forced: true,
        trigger: { player: "useCardToPlayered" },
        filter(event, player) {
            return event.card?.name === "sha";
        },
        logTarget: "target",
        async content(event, trigger, player) {
            const target = trigger.target;

            // 给这张【杀】打标记，方便后续 damage 子技能识别
            trigger.card.storage ??= {};
            trigger.card.storage.xiao_chongzhen = true;

            // 目标有基本牌 → 询问是否弃置
            let discarded = false;
            if (target.countCards("he", card => get.type(card) === "basic") > 0) {
                const result = await target
                    .chooseToDiscard({
                        position: "he",
                        filterCard(card) {
                            return get.type(card) === "basic";
                        },
                        prompt: "冲阵：弃置一张基本牌，否则此【杀】不可被【闪】响应",
                        ai(card) {
                            const target = get.player();
                            // 快死了 或 手上没有闪（留着也没用）→ 弃
                            if (target.hp <= 1 || target.countCards("h", "shan") > 0) {
                                return 6 - get.value(card);
                            }
                            return -1;
                        },
                    })
                    .forResult();
                discarded = result?.bool;
            }

            // 没弃 → 此【杀】不可被响应
            if (!discarded) {
                trigger.getParent().directHit.add(target);
                game.log(target, "不可响应", trigger.card);
            }
        },
        group: ["xiao_chongzhen_damage"],
        subSkill: {
            damage: {
                audio: ["xiao_chongzhen", 2],
                forced: true,
                trigger: { source: "damageSource" },
                filter(event, player) {
                    // 只对"被冲阵标记过的杀"生效，避免误伤其他杀
                    return event.card?.storage?.xiao_chongzhen && event.player.isIn();
                },
                logTarget: "player",
                async content(event, trigger, player) {
                    const target = trigger.player;

                    // 可弃牌不足 2 张 → 直接失去 1 点体力
                    if (target.countDiscardableCards(target, "he") < 2) {
                        await target.loseHp();
                        return;
                    }

                    const result = await target
                        .chooseControl({
                            controls: ["弃置两张牌", "失去1点体力"],
                            prompt: "冲阵：请选择一项",
                            ai() {
                                const target = get.player();
                                // 牌多、血多 → 弃牌
                                if (target.countCards("he") >= 3 && target.hp > 1) {
                                    return "弃置两张牌";
                                }
                                return "失去1点体力";
                            },
                        })
                        .forResult();

                    if (result.control === "弃置两张牌") {
                        await target.chooseToDiscard({
                            position: "he",
                            selectCard: 2,
                            forced: true,
                            prompt: "冲阵：弃置两张牌",
                        });
                    } else {
                        await target.loseHp();
                    }
                },
            },
        },
    },

    // ---------- 翊卫 ----------
    xiao_yiwei: {
        audio: "ext:谋定天下/audio/skill:1",
        locked: true,
        forced: true,
        marktext: "翊",
        intro: {
            content: "expansion",
            markcount: "expansion",
        },
        trigger: { global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"] },
        filter(event, player) {
            // ★ 防重入：如果"翊卫防御"正在操作，跳过主技能
            if (_status.xiao_yiwei_ignore) {
                return false;
            }
            // ★ 库存上限 7 张
            if (player.getExpansions("xiao_yiwei").length >= 7) {
                return false;
            }
            return get.info("xiao_yiwei").getCards(event).length > 0;
        },
        getCards(event) {
            return (event.cards ?? [])
                .filterInD("d")
                .filter(card => get.type(card) === "basic" && !card.hasGaintag("xiao_yiwei"));
        },
        async content(event, trigger, player) {
            // 锁定技：直接抓取，不询问
            let cards = get.info("xiao_yiwei").getCards(trigger);
            if (!cards.length) return;

            // ★ 计算剩余容量，超出部分丢弃
            const current = player.getExpansions("xiao_yiwei").length;
            const remain = 7 - current;
            if (remain <= 0) return;
            if (cards.length > remain) {
                cards = cards.slice(0, remain);
            }

            await player.addToExpansion(cards, "gain2").gaintag.add("xiao_yiwei");
            game.log(player, "将", cards, "置于武将牌上，称为「翊」");
        },
        group: ["xiao_yiwei_damage"],
        onremove(player, skill) {
            const cards = player.getExpansions(skill);
            if (cards.length) {
                player.loseToDiscardpile(cards);
            }
        },
        subSkill: {
            damage: {
                audio: ["xiao_yiwei", 1],
                trigger: { player: "damageBegin4" },
                filter(event, player) {
                    return (
                        player.getExpansions("xiao_yiwei").length > 0 &&
                        event.source &&
                        event.source.isIn()
                    );
                },
                logTarget: "source",
                check(event, player) {
                    return true;
                },
                async cost(event, trigger, player) {
                    const result = await player
                        .chooseCardButton(
                            "翊卫：将一张「翊」置入弃牌堆",
                            1,
                            player.getExpansions("xiao_yiwei")
                        )
                        .set("ai", button => 1 - get.value(button.link))
                        .forResult();
                    if (result?.bool && result.links?.length) {
                        event.result = {
                            bool: true,
                            cost_data: result.links[0],
                        };
                    }
                },
                async content(event, trigger, player) {
                    const card = event.cost_data;
                    if (!card) return;

                    // ★ 打锁：防止「翊」进弃牌堆时被主技能抓回来
                    _status.xiao_yiwei_ignore = true;
                    try {
                        await player.loseToDiscardpile([card]);
                    } finally {
                        _status.xiao_yiwei_ignore = false;
                    }
                    game.log(player, "将", card, "置入了弃牌堆");

                    const source = trigger.source;
                    const cardName = get.name(card);

                    let prevent = false;
                    if (source.countCards("he", c => get.name(c) === cardName) > 0) {
                        const result = await source
                            .chooseControl({
                                controls: ["弃置一张同名牌", "防止此伤害"],
                                prompt: "翊卫：请选择一项（同名牌：" + get.translation(cardName) + "）",
                                ai() {
                                    const p = get.player();
                                    const list = p.getCards("he", c => get.name(c) === cardName);
                                    if (list.some(c => get.value(c) < 5)) {
                                        return "弃置一张同名牌";
                                    }
                                    return "防止此伤害";
                                },
                            })
                            .forResult();
                        if (result.control === "弃置一张同名牌") {
                            await source.chooseToDiscard({
                                position: "he",
                                filterCard(c) {
                                    return get.name(c) === cardName;
                                },
                                forced: true,
                                prompt: "翊卫：弃置一张" + get.translation(cardName),
                            });
                        } else {
                            prevent = true;
                        }
                    } else {
                        prevent = true;
                    }

                    if (prevent) {
                        trigger.cancel();
                        game.log(player, "防止了此伤害");
                    }
                },
            },
        },
    },

    // ---------- 游龙 ----------
    xiao_youlong: {
        audio: "ext:谋定天下/audio/skill:1",
        trigger: { player: "phaseEnd" },
        getCard() {
            return get.autoViewAs({
                name: "sha",
                isCard: true,
                storage: { xiao_youlong: true },
            });
        },
        filter(event, player) {
            const card = get.info("xiao_youlong").getCard();
            return game.hasPlayer(target => player.canUse(card, target, false));
        },
        check(event, player) {
            const card = get.info("xiao_youlong").getCard();
            return game.hasPlayer(target => get.effect(target, card, player, player) > 0);
        },
        async cost(event, trigger, player) {
            const card = get.info("xiao_youlong").getCard();
            event.result = await player
                .chooseTarget({
                    prompt: get.prompt("xiao_youlong"),
                    prompt2: "视为对一名角色使用一张无距离限制的【杀】",
                    filterTarget(cardx, playerx, target) {
                        return playerx.canUse(card, target, false);
                    },
                    ai(target) {
                        return get.effect(target, card, get.player(), get.player());
                    },
                })
                .forResult();
        },
        async content(event, trigger, player) {
            const card = get.info("xiao_youlong").getCard();
            await player.useCard(card, event.targets[0]);
        },
        mod: {
            targetInRange(card, player, target) {
                if (card.storage?.xiao_youlong) {
                    return true;
                }
            },
        },
        group: ["xiao_youlong_start"],
        subSkill: {
            start: {
                audio: ["xiao_youlong", 1],
                trigger: { global: "phaseBegin" },
                filter(event, player) {
                    if (event.player === player) {
                        return false;
                    }
                    return get.info("xiao_youlong").filter(event, player);
                },
                check(event, player) {
                    return get.info("xiao_youlong").check(event, player);
                },
                async cost(event, trigger, player) {
                    await get.info("xiao_youlong").cost(event, trigger, player);
                },
                async content(event, trigger, player) {
                    await get.info("xiao_youlong").content(event, trigger, player);
                },
            },
        },
    },
};