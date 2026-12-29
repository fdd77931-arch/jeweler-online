<template>
  <article class="rules">
    <p class="rules__lead">
      你将扮演一位文艺复兴时期的宝石商人：采购矿脉、延揽工匠、赢取贵族的青睐。
      最先让声望达到 <strong>15 分</strong> 的玩家，将在本轮结束后加冕。
    </p>

    <div class="rules__grid">
      <section class="rules__section">
        <span class="rules__number">01</span>
        <h3>每回合，选择一种行动</h3>
        <ul class="rules__list">
          <li><b>拿取宝石：</b>拿 3 枚不同颜色的宝石；或拿 2 枚同色宝石（该颜色拿取前至少剩 4 枚）。若银行中可用的颜色不足 3 种，可以少拿。</li>
          <li><b>预留卡牌：</b>从市场或牌堆顶预留 1 张卡（最多 3 张），同时从银行取走 1 枚黄金（若还有）。</li>
          <li><b>购买卡牌：</b>购买市场中的明牌，或自己预留的卡牌。</li>
        </ul>
      </section>

      <section class="rules__section">
        <span class="rules__number">02</span>
        <h3>宝石、黄金与奖励</h3>
        <ul class="rules__list">
          <li>每张发展卡都有一个永久<b>奖励</b>。购买后，它会在之后购买卡牌时自动抵扣 1 枚对应颜色的费用。</li>
          <li><b>黄金</b>是万能宝石，可以替代任意颜色的费用。它只能通过预留卡牌获得，不能直接拿取。</li>
          <li>回合结束时，你最多持有 <b>10 枚宝石</b>（含黄金）；超出的部分需要立即归还银行。</li>
        </ul>
      </section>

      <section class="rules__section">
        <span class="rules__number">03</span>
        <h3>贵族、终局与胜负</h3>
        <ul class="rules__list">
          <li>购买卡牌后，若你的永久加成满足了某位贵族的要求，这位贵族会前来拜访，带来 <b>3 分</b>。同时满足多位时，由你选择一位。</li>
          <li>当有玩家达到 <b>15 分</b> 时，本轮继续到该玩家再次轮到时结束。结算时分数最高者获胜。</li>
          <li>若分数相同，<b>购买发展卡更少</b>的玩家胜出；仍然相同则共享胜利。</li>
        </ul>
      </section>

      <section class="rules__section">
        <span class="rules__number">04</span>
        <h3>在这张牌桌上的操作</h3>
        <ul class="rules__list">
          <li><b>点击市场明牌</b>查看费用与支付方案，再选择购买或预留。卡牌边缘的宝石数字是它的原始费用。</li>
          <li><b>点击牌堆</b>可以从牌堆顶秘密预留一张牌；对手只能看到你有几张留牌，看不到牌面。</li>
          <li><b>点击银行中的宝石</b>选择本回合要拿取的组合，再按“确认拿取”。你的预留牌在牌桌下方，可随时点击购买。</li>
          <li>每回合有时间限制；超时后系统会自动跳过或为你作出默认选择。掉线不会失去座位，重新打开邀请链接即可续局。</li>
        </ul>
      </section>
    </div>

    <aside class="rules__note">
      <span>牌桌礼仪</span>
      <p>
        规则引擎会在服务端校验每一步，所以你不需要担心误触或不同步。若不确定是否能支付，打开卡牌详情即可看到
        “奖励抵扣”“黄金补足”的实时拆解。
      </p>
    </aside>
  </article>
</template>

<style scoped>
.rules {
  color: rgba(239, 227, 208, 0.82);
  font-size: 13px;
  line-height: 1.75;
}

.rules__lead {
  margin-bottom: 24px;
  color: rgba(243, 230, 208, 0.9);
  font-family: var(--font-cn-serif);
  font-size: 17px;
  line-height: 1.85;
}

.rules__lead strong {
  color: var(--gold-bright);
  font-weight: 650;
}

.rules__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px 30px;
}

.rules__section {
  position: relative;
  min-width: 0;
  padding-top: 15px;
  border-top: 1px solid rgba(229, 204, 163, 0.14);
}

.rules__number {
  position: absolute;
  top: -10px;
  left: 0;
  padding-right: 8px;
  color: rgba(225, 187, 124, 0.72);
  font-family: var(--font-serif);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.08em;
  background: #0b1c15;
}

.rules__section h3 {
  margin-bottom: 10px;
  color: #f5ebdc;
  font-family: var(--font-cn-serif);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.015em;
}

.rules__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-left: 0;
}

.rules__list li {
  position: relative;
  padding-left: 14px;
}

.rules__list li::before {
  position: absolute;
  top: 0.72em;
  left: 0;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  content: "";
  background: rgba(225, 187, 124, 0.55);
}

.rules__list b {
  color: #f0dcb9;
  font-weight: 600;
}

.rules__note {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-top: 26px;
  padding: 15px 18px;
  border: 1px solid rgba(224, 185, 119, 0.15);
  border-radius: 14px;
  background: rgba(217, 177, 111, 0.055);
}

.rules__note span {
  flex: none;
  padding-top: 2px;
  color: var(--gold);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.18em;
  white-space: nowrap;
}

.rules__note p {
  color: rgba(237, 222, 199, 0.66);
  font-size: 13px;
  line-height: 1.7;
}

@media (max-width: 660px) {
  .rules__grid {
    grid-template-columns: 1fr;
    gap: 24px;
  }

  .rules__lead {
    font-size: 15px;
  }

  .rules__note {
    flex-direction: column;
    gap: 6px;
  }
}
</style>
