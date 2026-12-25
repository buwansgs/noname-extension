import { game, get, _status } from "noname";

export const skills = {
	jie_zhugezhan_zuilun: {
		trigger: { player: "phaseZhunbeiBegin" },
		direct: true,
		async content(event, trigger, player) {
			const result = await player.chooseControl("摸0张", "摸1张", "摸2张", "摸3张")
				.set("prompt", "罪论：选择摸牌数")
				.set("ai", () => "摸1张")
				.forResult();
			const num = ["摸0张", "摸1张", "摸2张", "摸3张"].indexOf(result.control);
			const y = Math.max(0, num);
			player.storage.jie_zhugezhan_zuilun_y = y;
			player.addTempSkill("jie_zhugezhan_zuilun_end");
			player.logSkill("jie_zhugezhan_zuilun");
			if (y) await player.draw(y);
		},
		subSkill: {
			end: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "phaseJieshuBegin" },
				onremove(player) { delete player.storage.jie_zhugezhan_zuilun_y; },
				async content(event, trigger, player) {
					const y = player.storage.jie_zhugezhan_zuilun_y ?? 0;
					const x = [
						player.isMinHandcard(),
						player.hasHistory("sourceDamage", evt => evt.num > 0),
						!player.hasHistory("lose", evt => evt.type === "discard"),
					].filter(Boolean).length;
					const cards = get.cards(3);
					await game.cardsGotoOrdering(cards);
					let top = cards.slice(), gained = [];
					if (cards.length && x >= y) {
						const result = await player.chooseToMove("罪论：将至多" + x + "张牌置于“获得”，其余牌排列为牌堆顶", true)
							.set("list", [["牌堆顶", cards.slice()], ["获得", []]])
							.set("maxGain", x)
							.set("filterMove", function (from, to, moved) {
								return to !== 1 || moved[1].length < _status.event.maxGain;
							})
							.set("filterOk", function (moved) {
								return moved[1].length <= _status.event.maxGain;
							})
							.forResult();
						if (result.bool && result.moved) [top, gained] = result.moved;
					}
					if (top.length) await game.cardsGotoPile(top.slice().reverse(), "insert");
					game.updateRoundNumber();
					if (x >= y && gained.length && player.isIn()) {
						await player.gain(gained, "draw");
					} else if (gained.length) {
						// 正常情况下不会进入此分支，确保牌离开暂存区。
						await game.cardsGotoPile(gained.slice().reverse(), "insert");
						game.updateRoundNumber();
					}
					// 这两个判断独立执行，等于时均成立。
					if (x <= y && player.isIn() && game.hasPlayer(target => target !== player)) {
						const result = await player.chooseTarget("罪论：选择一名其他角色，各失去1点体力", true,
							(card, source, target) => target !== source)
							.set("ai", target => -get.attitude(_status.event.player, target))
							.forResult();
						const target = result.targets?.[0];
						if (target) {
							player.line(target);
							await player.loseHp();
							if (target.isIn()) await target.loseHp();
						}
					}
					if (x === y && player.isIn()) {
						player.addSkill("jie_zhugezhan_chengshi");
						try {
							await player.chooseToUse({
								prompt: "乘势：你可以使用一张无距离限制且不可被响应的牌",
							}).forResult();
						} finally {
							player.removeSkill("jie_zhugezhan_chengshi");
						}
					}
				},
			},
		},
	},
	jie_zhugezhan_chengshi: {
		// 由罪论在 X=Y 时调用的用牌辅助技能。
		charlotte: true,
		mod: {
			targetInRange() { return true; },
		},
		forced: true,
		popup: false,
		trigger: { player: "useCard1" },
		content(event, trigger, player) {
			trigger.directHit.addArray(game.players);
			trigger.nowuxie = true;
			player.removeSkill("jie_zhugezhan_chengshi");
		},
	},
	jie_zhugezhan_fuyin: {
		locked: true,
		forced: true,
		popup: false,
		trigger: { target: "useCardToTargeted" },
		filter(event, player) {
			return ["sha", "juedou"].includes(event.card?.name) &&
				!player.hasSkill("jie_zhugezhan_fuyin_seen");
		},
		async content(event, trigger, player) {
			// 首次成为目标即记录，即便手牌数比较失败也不再判断。
			player.addTempSkill("jie_zhugezhan_fuyin_seen");
			if (trigger.player && player.countCards("h") <= trigger.player.countCards("h")) {
				player.logSkill("jie_zhugezhan_fuyin");
				trigger.getParent().excluded.add(player);
			}
		},
		subSkill: {
			seen: { charlotte: true },
		},
	},
};


