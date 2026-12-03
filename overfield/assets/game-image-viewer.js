(() => {
  'use strict';
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  // Poster number from data/client-art.csv; zh-CN captions from the verified client locale table.
  const officialCaptions = Object.freeze({
    "cast/beihaim.webp": {"localeId":11040,"text":"远游的朋友，于另一个世界再会。","title":"贝海姆世界"},
    "cast/liang.webp": {"localeId":10800,"text":"细雨烟茶烹顾渚，良泊故旧是蒙山。","title":"雨茶"},
    "cast/parsifal.webp": {"localeId":10370,"text":"不想画画的时候，帕也会找点别的事情来做，比如照料花草。","title":"照料花草"},
    "cast/qiqi.webp": {"localeId":10950,"text":"“周末狂欢节”正式开播！只要关注了琪琪，每天都会变成购物狂欢节！","title":"小小琪琪"},
    "cast/saki.webp": {"localeId":11260,"text":"“在空间能找回失去的一切”——曾经失去的，这样就找回了一个。","title":"找回失去的"},
    "episode-083.webp": {"localeId":10830,"text":"昏暗的灯光下，洛跪坐在烛光里，选中了今天的第一张牌。","title":"开牌仪式"},
    "episode-085.webp": {"localeId":10850,"text":"“欢迎光临Star Buster咖啡厅！”","title":"欢迎光临"},
    "episode-087.webp": {"localeId":10870,"text":"光接下了她的第一个探索任务。","title":"该战斗了"},
    "episode-098.webp": {"localeId":10980,"text":"满树樱花倒映在碧绿的水面，这是谁家别致的樱花庭院。","title":"缸中景"},
    "episode-101.webp": {"localeId":11010,"text":"“我们在看瓶中小径的时候，也会有人像这样看着我们吗？”","title":"瓶中小径"},
    "episode-107.webp": {"localeId":11070,"text":"“加油！离抓到菇菇就差一点了！”“嘿嘿，看我的吧！”","title":"一起抓菇菇"},
    "episode-110.webp": {"localeId":11100,"text":"少女漫画总是从樱花树下的浪漫邂逅开始——咦，那里的少年少女就像漫画书里的……","title":"幻想樱花道"},
    "episode-119.webp": {"localeId":11190,"text":"“小马，转！魔术，变！彩带，玩具，还有我最喜欢的糖——表演，要开始啦！”","title":"魔术转转转"},
    "episode-203.webp": {"localeId":12030,"text":"小小吸血鬼，抱着糖果准备入睡。愿她在万圣节，做一个糖果般甜蜜的梦。","title":"万圣糖果梦"},
    "eye-over-sakura-480.webp": {"localeId":11230,"text":"樱庭的天空出现了“眼”，带来的不仅仅是恐惧，还有……","title":"眼现象"},
    "eye-over-sakura-960.webp": {"localeId":11230,"text":"樱庭的天空出现了“眼”，带来的不仅仅是恐惧，还有……","title":"眼现象"},
    "eye-over-sakura.webp": {"localeId":11230,"text":"樱庭的天空出现了“眼”，带来的不仅仅是恐惧，还有……","title":"眼现象"},
    "farewell-witch.webp": {"localeId":11420,"text":"谢谢你们能来，几位小小的魔女。再见——愿那颗“星星”能保佑你们。","title":"再见了，魔女"},
    "field-exploration.webp": {"localeId":11030,"text":"在开满野花的树丛中，她们进行了一次野外探索。","title":"野外探索"},
    "ghost-song.webp": {"localeId":11290,"text":"是‘幽灵的歌声’……响起来了！","title":"幽灵的歌声"},
    "mirror-world.webp": {"localeId":11080,"text":"从雨后镜面般的积水中，菲看见了她所熟悉的另一个世界。","title":"镜像世界"},
    "shis-friend.webp": {"localeId":11270,"text":"珂？你怎么在这里？","title":"诗的朋友"},
    "story-120.webp": {"localeId":11200,"text":"烟花好漂亮啊——上次和大家一起看烟花，好像是很久以前的事了……那下次再一起来看吧？","title":"烟花"},
    "story-122.webp": {"localeId":11220,"text":"绝对不要抬头——因为“黑月”只会带走送月的人。","title":"凝视"},
    "story-125.webp": {"localeId":11250,"text":"为了找到姐姐，为了面对“眼”和那片黑暗的世界，无论遇到什么我都不会逃避。","title":"努力的理由"},
    "story-126.webp": {"localeId":11260,"text":"“在空间能找回失去的一切”——曾经失去的，这样就找回了一个。","title":"找回失去的"},
    "story-128.webp": {"localeId":11280,"text":"那个熟悉的背影，现在又出现在了她的面前。","title":"熟悉的背影"},
    "story-130.webp": {"localeId":11300,"text":"你好！你是海伦吗？","title":"幽灵海伦"},
    "story-132.webp": {"localeId":11320,"text":"不过看她手臂的颜色，感觉很奇怪，她应该是人类吧？","title":"神秘少女"},
    "story-133.webp": {"localeId":11330,"text":"这是咖啡厅，是大家一起吃甜点喝咖啡聊天的地方。","title":"集会"},
    "story-134.webp": {"localeId":11340,"text":"一千七百年的回忆啊，那一定很长吧？","title":"比加里的回忆"},
    "story-135.webp": {"localeId":11350,"text":"我的弟弟，他把这两种花纹放在了一起。","title":"辉与和"},
    "story-136.webp": {"localeId":11360,"text":"等天亮起来的时候，‘光’会比夜晚多很多。","title":"光"},
    "story-137.webp": {"localeId":11370,"text":"师姐说过看到这种白衣服的坏人一定要出手，这次就让我小伏来——","title":"伏的误会"},
    "story-138.webp": {"localeId":11380,"text":"像是庙会红红的灯笼……灯笼是月兔在保佑我，是家人在等我回家。","title":"兔的祈祷"},
    "story-139.webp": {"localeId":11390,"text":"最后一次演出也是阿虎第一次登台。","title":"难忘的回忆"},
    "story-140.webp": {"localeId":11400,"text":"这是最棒的礼物，以及最浪漫的惊喜——祝你，生日快乐。","title":"洛洛莓的礼物"},
    "story-141.webp": {"localeId":11410,"text":"在童话般的蛋糕世界里，格和莉你追我赶，玩起了小孩子的游戏。","title":"小孩子的游戏"},
    "story-143.webp": {"localeId":11430,"text":"队长还有大家都在期待宁宁的歌声——来吧，一起将这首歌献给大家！","title":"献给你们的歌"},
    "story-144.webp": {"localeId":11440,"text":"和桃桃一起的话，就一定可以……请听，我们的歌！","title":"请听我们的歌"},
    "story-145.webp": {"localeId":11450,"text":"被小心翼翼珍藏着的心愿，在舞台中央闪闪发光——“队长，我回来了。”","title":"心愿璀璨如星"},
    "visitor.webp": {"localeId":11310,"text":"至少在‘湮灭’来临之前，我们都还有选择的余地。","title":"来访者"}
  });

  const selector = '.game-plate img, .topic-photo img, .cover-art img, .hero-art img, .welcome-print__paper img, .cast-cover figure img, .pair-portrait img, .time-picture img';
  for (const img of document.querySelectorAll(selector)) {
    if (img.closest('a, button, summary')) continue;
    const figure = img.closest('figure');
    const caption = figure?.querySelector('figcaption');
    const label = caption?.querySelector('strong')?.textContent
      || caption?.textContent.match(/《[^》]+》/)?.[0] || img.alt || '游戏映像';
    const link = document.createElement('a');
    link.href = img.src;
    link.className = 'game-image-link';
    link.dataset.imageTitle = label;
    if (caption) {
      const copy = caption.cloneNode(true);
      copy.querySelectorAll('.scene-source, a[href^="reader.html"]').forEach(node => node.remove());
      if (copy.querySelector('strong')?.textContent.trim() === label.trim()) copy.querySelector('strong').remove();
      if (copy.querySelector('b') && copy.textContent.includes('游戏映像')) copy.querySelector('b').remove();
      link.dataset.imageEditorial = copy.textContent.replace(/\s+/g, ' ').trim();
    }
    link.setAttribute('aria-label', '查看大图：' + label);
    link.setAttribute('aria-haspopup', 'dialog');
    img.before(link);
    link.append(img);
    const badge = document.createElement('span');
    badge.className = 'game-image-badge';
    badge.textContent = '放大';
    badge.setAttribute('aria-hidden', 'true');
    link.append(badge);
  }

  const dialog = document.createElement('dialog');
  dialog.className = 'game-image-viewer';
  dialog.setAttribute('aria-labelledby', 'game-image-title');
  dialog.innerHTML = `<div class="game-image-frame">
    <div class="game-image-toolbar"><h2 id="game-image-title"></h2>
      <button type="button" class="game-image-close" autofocus aria-label="关闭大图">×</button></div>
    <div class="game-image-stage" tabindex="0" aria-label="图片查看区域"><img alt=""></div>
    <div class="game-image-caption" id="game-image-caption" hidden><small></small><p></p></div>
    <div class="game-image-tools"><button type="button" class="game-image-size" aria-pressed="false">原始尺寸</button>
      <a class="game-image-source" target="_blank" rel="noopener">在新标签页打开</a></div></div>`;
  const stage = dialog.querySelector('.game-image-stage');
  const image = stage.querySelector('img');
  const size = dialog.querySelector('.game-image-size');
  const caption = dialog.querySelector('.game-image-caption');
  let trigger;
  let startedOnBackdrop = false;
  function setActualSize(actual) {
    stage.classList.toggle('actual-size', actual);
    size.setAttribute('aria-pressed', String(actual));
    size.textContent = actual ? '适合屏幕' : '原始尺寸';
    stage.scrollTo(0, 0);
  }
  size.addEventListener('click', () => setActualSize(!stage.classList.contains('actual-size')));
  dialog.querySelector('.game-image-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('pointerdown', event => { startedOnBackdrop = event.target === dialog; });
  dialog.addEventListener('click', event => { if (event.target === dialog && startedOnBackdrop) dialog.close(); });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('game-image-viewing');
    image.removeAttribute('src');
    trigger?.focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a.game-image-link');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const file = new URL(link.href).pathname.split('/assets/').at(-1);
    const original = Object.hasOwn(officialCaptions, file) ? officialCaptions[file] : null;
    const editorial = link.dataset.imageEditorial;
    const label = original ? '《' + original.title + '》' : (link.dataset.imageTitle || '游戏映像');
    const copy = original?.text || (editorial === label ? '' : editorial);
    caption.hidden = !copy;
    caption.querySelector('small').textContent = original ? '游戏图注' : '手记图注';
    caption.querySelector('p').textContent = copy || '';
    if (copy) dialog.setAttribute('aria-describedby', 'game-image-caption');
    else dialog.removeAttribute('aria-describedby');
    if (!dialog.isConnected) document.body.append(dialog);
    dialog.querySelector('h2').textContent = label;
    dialog.querySelector('.game-image-source').href = link.href;
    image.alt = link.querySelector('img')?.alt || label;
    image.src = link.href;
    try {
      dialog.showModal();
    } catch {
      return; // The link can still navigate directly to the file.
    }
    event.preventDefault();
    trigger = link;
    startedOnBackdrop = false;
    setActualSize(false);
    document.documentElement.classList.add('game-image-viewing');
  });
})();
