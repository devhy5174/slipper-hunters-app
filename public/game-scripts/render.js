// ============================================================
// src/game/render.js
// 캔버스 그리기 전부(배경·캐릭터·몬스터·이펙트·HUD 보조).
// 로딩 순서: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// ============================================================
function drawCrescentShape(x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(r * 0.48, 0, r * 0.84, Math.PI * 1.42, Math.PI * 0.58, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
// Static backdrop (gradient, colour pools, grid, centre rings) is
// baked into an offscreen canvas per arena size and blitted each
// frame — repainting three full-screen gradients plus the grid every
// frame ate into the frame budget. Only the twinkling stars are
// drawn live, on top of the cached backdrop.
var bgCache = null;
function drawBackground() {
  if (
    !bgCache ||
    bgCache.width !== canvas.width ||
    bgCache.height !== canvas.height ||
    bgCache.dungeon !== currentDungeon
  ) {
    bgCache = document.createElement("canvas");
    bgCache.width = canvas.width;
    bgCache.height = canvas.height;
    var g = bgCache.getContext("2d");
    g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    bgCache.dungeon = currentDungeon;
    var theme = dungeonDef().bg;
    var grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, theme.top);
    grad.addColorStop(0.62, theme.mid);
    grad.addColorStop(1, theme.bot);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    // soft colour pools
    var pool = g.createRadialGradient(
      W * 0.22,
      H * 0.3,
      10,
      W * 0.22,
      H * 0.3,
      W * 0.55,
    );
    pool.addColorStop(0, theme.pool);
    pool.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = pool;
    g.fillRect(0, 0, W, H);
    var pool2 = g.createRadialGradient(
      W * 0.82,
      H * 0.78,
      10,
      W * 0.82,
      H * 0.78,
      W * 0.5,
    );
    pool2.addColorStop(0, theme.pool2);
    pool2.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = pool2;
    g.fillRect(0, 0, W, H);
    // grid floor
    g.strokeStyle = "rgba(233,228,255,.07)";
    g.lineWidth = 1;
    g.beginPath();
    for (var gx = 22; gx < W; gx += 44) {
      g.moveTo(gx, 0);
      g.lineTo(gx, H);
    }
    for (var gy = 22; gy < H; gy += 44) {
      g.moveTo(0, gy);
      g.lineTo(W, gy);
    }
    g.stroke();
    // centre ring
    g.strokeStyle = theme.ring;
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(
      W / 2,
      H * 0.55,
      Math.min(W, H) * 0.3,
      Math.min(W, H) * 0.3 * 0.62,
      0,
      0,
      Math.PI * 2,
    );
    g.stroke();
    g.strokeStyle = "rgba(233,228,255,.12)";
    g.beginPath();
    g.ellipse(
      W / 2,
      H * 0.55,
      Math.min(W, H) * 0.3 * 0.72,
      Math.min(W, H) * 0.3 * 0.45,
      0,
      0,
      Math.PI * 2,
    );
    g.stroke();
  }
  // opaque base first (covers the shake margin), then the backdrop:
  // every frame fully repaints, so no ghost trails can linger
  ctx.globalAlpha = 1;
  ctx.fillStyle = dungeonDef().bg.mid;
  ctx.fillRect(-24, -24, W + 48, H + 48);
  ctx.drawImage(bgCache, 0, 0, W, H);
  // stars
  bgStars.forEach(function (s) {
    var tw = reduced ? 0.5 : 0.34 + 0.28 * Math.sin(timeNow * 2 + s.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.lime ? "#b9e62e" : "#ffffff";
    ctx.beginPath();
    ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}
function drawShadow(x, y, w) {
  ctx.fillStyle = "rgba(8,6,18,.42)";
  ctx.beginPath();
  ctx.ellipse(x, y + 3, w / 2, w * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
}
// 포즈 기울기: 포즈 시트는 좌우 옆모습이라 위아래로 쏘거나 휘두르면
// 어색하다. 좌우 반전은 유지한 채 몸 전체를 목표 방향으로 기울이되,
// 완전히 뒤집히지 않게 최대 약 35도(0.61rad)까지만 기울인다.
// 반환값은 반전된 로컬 좌표 기준 회전각이다(위쪽 목표 = 음수).
function poseTilt(ang, face) {
  var local = face > 0 ? ang : Math.PI - ang;
  while (local > Math.PI) local -= Math.PI * 2;
  while (local < -Math.PI) local += Math.PI * 2;
  return Math.max(-0.61, Math.min(0.61, local));
}
// 궁수 발사 포즈: 발사 직전 0.21초 동안 조준(3)→당기기(4)→꽉 당기기(5),
// 발사 순간부터 0.13초 발사(6) 프레임. 전체 0.34초로 발사 간격
// 0.62초 안에 끝나고, 이동·걷기 속도는 건드리지 않는다(그림만 교체).
// 스킬 동작·피격 중에는 기존 애니메이션이 우선한다.
function archerPose() {
  if (!hero || currentJob !== "archer" || state !== "playing") return null;
  // 직업 스킬(관통 화살)·빛화살 난사·화살비·빛 화살 폭풍:
  // 조준(3)→당기기(4)→꽉 당기기(5)→발사(6). 필살기는 하늘을 향해
  // 쏘는 각도로 기울인다. 난사는 화살이 차례로 나가는 동안
  // 꽉 당기기(5)와 발사(6)를 번갈아 반복해 계속 쏘는 모습이 된다.
  if (
    hero.action &&
    (hero.action.kind === "job" ||
      hero.action.kind === "star" ||
      hero.action.kind === "lime" ||
      hero.action.kind === "spin" ||
      hero.action.kind === "ult") &&
    hero.hitT <= 0
  ) {
    var act = hero.action;
    var ang =
      act.kind === "ult"
        ? -Math.PI / 2 + hero.face * 0.38
        : !act.fired && act.target && !act.target.dead && act.target.dying <= 0
          ? Math.atan2(
              monCenterY(act.target) - heroCenterY(),
              act.target.x - hero.x,
            )
          : act.ang || 0;
    var face = act.kind === "ult" ? hero.face : Math.cos(ang) >= 0 ? 1 : -1;
    var frame =
      act.kind === "job"
        ? act.t < 0.1
          ? 3
          : act.t < 0.18
            ? 4
            : !act.fired
              ? 5
              : 6
        : act.kind === "star"
          ? act.t < 0.12
            ? 3
            : act.t < 0.24
              ? 4
              : !act.fired
                ? 5
                : reduced
                  ? 6
                  : Math.floor((act.t - 0.34) / 0.09) % 2 === 0
                    ? 6
                    : 5
          : act.kind === "lime"
            ? act.t < 0.07
              ? 3
              : !act.fired
                ? 4
                : 5
            : act.kind === "spin"
              ? act.t < 0.2
                ? 3
                : act.t < 0.44
                  ? 4
                  : !act.fired
                    ? 5
                    : 6
              : act.t < 0.12
                ? 3
                : act.t < 0.26
                  ? 4
                  : !act.fired
                    ? 5
                    : 6;
    return {
      job: "archer",
      frame: frame,
      face: face,
      tilt: poseTilt(ang, face),
      scale:
        act.kind === "job"
          ? 1.14
          : act.kind === "star"
            ? 1.18
            : act.kind === "lime"
              ? 1.08
              : act.kind === "spin"
                ? 1.3
                : 1.36,
    };
  }
  if (hero.action || hero.hitT > 0) return null;
  if (hero.archerPoseT > 0) {
    var f = hero.archerFace || hero.face;
    return {
      job: "archer",
      frame: 6,
      face: f,
      tilt: poseTilt(hero.archerAng || 0, f),
      scale: hero.archerPoseScale || 1,
    };
  }
  if (basicCd > 0 && basicCd <= 0.21) {
    var target = nearestMonster(
      jobBalance().basic.range * archerRangeMul() * SF,
    );
    if (!target) return null;
    var face = target.x >= hero.x ? 1 : -1;
    var ang = Math.atan2(monCenterY(target) - heroCenterY(), target.x - hero.x);
    return {
      job: "archer",
      frame: basicCd > 0.14 ? 3 : basicCd > 0.07 ? 4 : 5,
      face: face,
      tilt: poseTilt(ang, face),
    };
  }
  return null;
}
// 전사 회전 베기 포즈: 캐릭터가 왕슬리퍼를 들고 세로축으로 돈다.
// 옆모습에서는 전사 마무리 프레임(5)으로 슬리퍼를 뻗어 잡고,
// 앞/뒤를 지날 때는 기존 회전 프레임(spin-3/spin-2)을 써서 몸이
// 실제로 돌아가는 모습이 보인다. 슬리퍼 궤적도 같은 angle을 쓴다.
// 0.9초에 두 바퀴(동작 줄이기에서는 한 바퀴)를 정확히 마쳐
// 시작 방향으로 복귀한다.
function warriorWhirlPose() {
  if (!hero || !hero.whirl || hero.hitT > 0) return null;
  if (hero.action && hero.action.kind !== "star") return null;
  var whirl = hero.whirl;
  var p = Math.max(0, Math.min(1, whirl.t / whirl.dur));
  // 시작과 끝은 살짝 느리게, 중간은 빠르게 돌아 방향 복귀가 튀지 않는다
  var eased = reduced ? p : p - Math.sin(p * Math.PI * 2) * 0.04;
  var turns = reduced ? 1 : 2;
  var startAng = whirl.face > 0 ? 0 : Math.PI;
  var angle = startAng + whirl.dir * turns * Math.PI * 2 * eased;
  var side = Math.cos(angle); // -1 왼쪽 · 1 오른쪽
  var depth = Math.sin(angle); // 1 앞쪽 · -1 뒤쪽
  var face,
    frame = 5,
    bodyFrame = null;
  var canvasW = 320,
    imgH = 292,
    scaleX;
  if (Math.abs(side) >= 0.58) {
    face = side >= 0 ? 1 : -1;
    scaleX = face * (0.74 + Math.abs(side) * 0.26);
  } else if (depth > 0) {
    bodyFrame = "spin-3"; // 앞모습
    face = whirl.dir;
    canvasW = heroDef().canvasW;
    imgH = 276;
    scaleX = face * (0.8 + depth * 0.2);
  } else {
    bodyFrame = "spin-2"; // 뒷모습
    face = -whirl.dir;
    canvasW = heroDef().canvasW;
    imgH = 276;
    scaleX = face * (0.8 + Math.abs(depth) * 0.2);
  }
  return {
    job: "warrior",
    frame: frame,
    bodyFrame: bodyFrame,
    canvasW: canvasW,
    imgH: imgH,
    face: face,
    scaleX: scaleX,
    tilt: (hero.whirlLean || 0) + depth * whirl.dir * 0.035,
    scale: 1.5,
    whirl: true,
    angle: angle,
    progress: p,
    side: side,
    depth: depth,
    dir: whirl.dir,
    design: whirl.design,
    bob: (reduced ? 2 : 4.5) * Math.abs(depth) * SF,
  };
}
// 전사 휘두르기 포즈: 휘두르기 직전 0.2초 동안 잡기(2)→머리 위로
// 들어올리기(3), 휘두르는 순간부터 내려찍기(4)→마무리(5) 프레임.
// 내려찍는 순간에 금빛 충격파가 터진다. 전체 0.48초로
// 휘두르기 간격 1.15초 안에 끝나고, 이동 속도는 건드리지 않는다.
// 스킬 동작·피격 중에는 기존 애니메이션이 우선한다.
function warriorPose() {
  if (!hero || currentJob !== "warrior" || state !== "playing") return null;
  var whirlPose = warriorWhirlPose();
  if (whirlPose) return whirlPose;
  // 방패돌진: 잡기(2)로 방패를 세우고, 발동 뒤 마무리(5) 자세로
  // 앞으로 뻗은 채 돌진한다. 방패 그림은 drawDefense가 앞에 그린다.
  if (hero.action && hero.action.kind === "lime" && hero.hitT <= 0) {
    var defAct = hero.action;
    var defFace = defAct.defenseDir
      ? defAct.defenseDir.x >= 0
        ? 1
        : -1
      : hero.face;
    return {
      job: "warrior",
      frame: defAct.fired ? 5 : 2,
      face: defFace,
      tilt: poseTilt(defAct.ang || 0, defFace) * 0.45,
      scale: 1.22,
    };
  }
  // 회전 베기 준비: 잡기(2)→들어올리기(3), 회전이 끝난 직후에는
  // 시작 방향을 본 마무리 프레임(5)으로 잠깐 버틴다.
  if (hero.action && hero.action.kind === "star" && hero.hitT <= 0) {
    var starAct = hero.action;
    var starFace = starAct.face || hero.face;
    return {
      job: "warrior",
      frame: starAct.fired ? 5 : starAct.t < 0.16 ? 2 : 3,
      face: starFace,
      tilt: poseTilt(starAct.ang || 0, starFace) * 0.3,
      scale: 1.2,
    };
  }
  // 직업 스킬(왕슬리퍼 내려찍기)·왕슬리퍼 땅찍기·거대 왕슬리퍼:
  // 잡기(2)→들어올리기(3)→내려찍기(4)→마무리(5). 땅찍기는 슬리퍼를
  // 더 크게(scale) 들어올렸다가 충격파와 같은 순간에 내려찍는다.
  if (
    hero.action &&
    (hero.action.kind === "job" ||
      hero.action.kind === "spin" ||
      hero.action.kind === "ult") &&
    hero.hitT <= 0
  ) {
    var act = hero.action;
    var ang =
      !act.fired && act.target && !act.target.dead && act.target.dying <= 0
        ? Math.atan2(
            monCenterY(act.target) - heroCenterY(),
            act.target.x - hero.x,
          )
        : act.ang || 0;
    var face = Math.cos(ang) >= 0 ? 1 : -1;
    var frame =
      act.kind === "job"
        ? act.t < 0.14
          ? 2
          : act.t < 0.3
            ? 3
            : act.t < 0.43
              ? 4
              : 5
        : act.kind === "spin"
          ? act.t < 0.22
            ? 2
            : act.t < 0.62
              ? 3
              : act.t < 0.82
                ? 4
                : 5
          : act.t < 0.12
            ? 2
            : act.t < 0.36
              ? 3
              : act.t < 0.56
                ? 4
                : 5;
    return {
      job: "warrior",
      frame: frame,
      face: face,
      tilt: poseTilt(ang, face),
      scale: act.kind === "job" ? 1.22 : act.kind === "spin" ? 1.44 : 1.32,
    };
  }
  if (hero.action || hero.hitT > 0) return null;
  if (hero.warriorPoseT > 0) {
    var f = hero.warriorFace || hero.face;
    return {
      job: "warrior",
      frame: hero.warriorPoseT > 0.13 ? 4 : 5,
      face: f,
      tilt: poseTilt(hero.warriorAng || 0, f),
    };
  }
  if (basicCd > 0 && basicCd <= 0.2) {
    var range = jobBalance().basic.range * warriorSizeMul() * SF;
    var target = nearestMonster(range + 30);
    if (!target) return null;
    var face = target.x >= hero.x ? 1 : -1;
    var ang = Math.atan2(monCenterY(target) - heroCenterY(), target.x - hero.x);
    return {
      job: "warrior",
      frame: basicCd > 0.12 ? 2 : 3,
      face: face,
      tilt: poseTilt(ang, face),
    };
  }
  return null;
}
// 마법사 시전 포즈: 별비가 떨어지기 직전 0.36초 동안 두 손
// 모으기(2)→손 들어 올리기(3)→하늘로 손 뻗기(4), 떨어지는 순간부터
// 마법 시전(5) 프레임. 전체 0.6초로 기본 공격 간격 2.4초 안에 끝나고,
// 이동 속도는 건드리지 않는다(그림만 교체). 직업 스킬·별 마법·
// 땅찍기·필살기도 같은 순서로 시전한다(필살기는 하늘을 향해 기울인다).
// 발차기·피격 중에는 기존 애니메이션이 우선한다. 순간이동도 같은
// 순서로 빛을 모았다가 사라진다.
function magePose() {
  if (!hero || currentJob !== "mage" || state !== "playing") return null;
  if (
    hero.action &&
    (hero.action.kind === "job" ||
      hero.action.kind === "star" ||
      hero.action.kind === "lime" ||
      hero.action.kind === "spin" ||
      hero.action.kind === "ult") &&
    hero.hitT <= 0
  ) {
    var act = hero.action;
    var ang =
      act.kind === "ult"
        ? -Math.PI / 2 + hero.face * 0.38
        : !act.fired && act.target && !act.target.dead && act.target.dying <= 0
          ? Math.atan2(
              monCenterY(act.target) - heroCenterY(),
              act.target.x - hero.x,
            )
          : act.ang || 0;
    var face =
      act.kind === "ult" || act.kind === "spin" || act.kind === "lime"
        ? act.face || hero.face
        : Math.cos(ang) >= 0
          ? 1
          : -1;
    var frame =
      act.kind === "job"
        ? act.t < 0.12
          ? 2
          : act.t < 0.22
            ? 3
            : !act.fired
              ? 4
              : 5
        : act.kind === "star"
          ? act.t < 0.14
            ? 2
            : act.t < 0.26
              ? 3
              : !act.fired
                ? 4
                : 5
          : act.kind === "lime"
            ? act.t < 0.1
              ? 2
              : act.t < 0.18
                ? 3
                : !act.fired
                  ? 4
                  : 5
            : act.kind === "spin"
              ? act.t < 0.2
                ? 2
                : act.t < 0.42
                  ? 3
                  : !act.fired
                    ? 4
                    : 5
              : act.t < 0.14
                ? 2
                : act.t < 0.28
                  ? 3
                  : !act.fired
                    ? 4
                    : 5;
    return {
      job: "mage",
      frame: frame,
      face: face,
      tilt: poseTilt(ang, face),
      scale:
        act.kind === "job"
          ? 1.12
          : act.kind === "star"
            ? 1.18
            : act.kind === "lime"
              ? 1.14
              : act.kind === "spin"
                ? 1.25
                : 1.32,
    };
  }
  if (hero.action || hero.hitT > 0) return null;
  if (hero.magePoseT > 0) {
    var f = hero.mageFace || hero.face;
    return {
      job: "mage",
      frame: 5,
      face: f,
      tilt: poseTilt(hero.mageAng || 0, f),
      scale: 1.05,
    };
  }
  if (basicCd > 0 && basicCd <= 0.36) {
    if (!nearestMonster(jobBalance().basic.range * SF)) return null;
    var center = clusterCenter(null);
    if (!center) return null;
    var face2 = center.x >= hero.x ? 1 : -1;
    var ang2 = Math.atan2(center.y - heroCenterY(), center.x - hero.x);
    return {
      job: "mage",
      frame: basicCd > 0.24 ? 2 : basicCd > 0.12 ? 3 : 4,
      face: face2,
      tilt: poseTilt(ang2, face2),
    };
  }
  return null;
}
// 폭탄술사 투척 포즈: 던지기 직전 0.3초 동안 작은 슬리퍼를 잡기(2)→
// 팔 뒤로 젖히기(3), 던지는 순간 손이 비어 힘껏 던지기(4)→던진 뒤(5)
// 프레임에서는 빈손이다(handScale 0). 다음 던지기 전에 손에 다시 팝.
// 전체 0.58초로 기본 공격 간격 1.7초 안에 끝나고, 이동 속도는
// 건드리지 않는다. 직업 스킬·폭탄 뿌리기·대폭발·연쇄 대폭발도
// 같은 순서로 던진다(필살기는 하늘을 향해 기울인다).
function bomberPose() {
  if (!hero || currentJob !== "bomber" || state !== "playing") return null;
  if (
    hero.action &&
    (hero.action.kind === "job" ||
      hero.action.kind === "star" ||
      hero.action.kind === "lime" ||
      hero.action.kind === "spin" ||
      hero.action.kind === "ult") &&
    hero.hitT <= 0
  ) {
    var act = hero.action;
    var ang =
      act.kind === "ult"
        ? -Math.PI / 2 + hero.face * 0.5
        : !act.fired && act.target && !act.target.dead && act.target.dying <= 0
          ? Math.atan2(
              monCenterY(act.target) - heroCenterY(),
              act.target.x - hero.x,
            )
          : act.ang || 0;
    var face =
      act.kind === "ult" || act.kind === "spin" || act.kind === "lime"
        ? act.face || hero.face
        : Math.cos(ang) >= 0
          ? 1
          : -1;
    var frame =
      act.kind === "lime"
        ? // 연막폭탄: 잡기(2) -> 팔 뒤로 젖히기(3) -> 바닥으로 던지기(4)
          // -> 던진 뒤(5). 폭탄은 4에서 손을 떠나 바닥으로 날아간다.
          act.t < 0.1
          ? 2
          : !act.fired
            ? 3
            : act.t < 0.38
              ? 4
              : 5
        : act.kind === "job"
          ? act.t < 0.12
            ? 2
            : !act.fired
              ? 3
              : act.t < 0.38
                ? 4
                : 5
          : act.kind === "star"
            ? act.t < 0.14
              ? 2
              : !act.fired
                ? 3
                : act.t < 0.46
                  ? 4
                  : 5
            : act.kind === "spin"
              ? act.t < 0.22
                ? 2
                : !act.fired
                  ? 3
                  : act.t < 0.8
                    ? 4
                    : 5
              : act.t < 0.14
                ? 2
                : !act.fired
                  ? 3
                  : act.t < 0.54
                    ? 4
                    : 5;
    return {
      job: "bomber",
      frame: frame,
      face: face,
      tilt: poseTilt(ang, face),
      handScale: bomberHandScale(),
      scale:
        act.kind === "job"
          ? 1.18
          : act.kind === "star"
            ? 1.24
            : act.kind === "lime"
              ? 1.22
              : act.kind === "spin"
                ? 1.38
                : 1.34,
    };
  }
  if (hero.action || hero.hitT > 0) return null;
  if (hero.bomberPoseT > 0) {
    var f = hero.bomberFace || hero.face;
    return {
      job: "bomber",
      frame: hero.bomberPoseT > 0.14 ? 4 : 5,
      face: f,
      tilt: poseTilt(hero.bomberAng || 0, f),
      scale: 1.08,
      handScale: bomberHandScale(), // 던진 뒤라 빈손(0)
    };
  }
  if (basicCd > 0 && basicCd <= 0.3) {
    var target = nearestMonster(jobBalance().basic.range * SF);
    if (!target) return null;
    var face2 = target.x >= hero.x ? 1 : -1;
    var ang2 = Math.atan2(
      monCenterY(target) - heroCenterY(),
      target.x - hero.x,
    );
    return {
      job: "bomber",
      frame: basicCd > 0.15 ? 2 : 3,
      face: face2,
      tilt: poseTilt(ang2, face2),
      handScale: bomberHandScale(),
    };
  }
  return null;
}
// 평소 무기: 네 직업 모두 공격할 때만이 아니라 서 있을 때와 이동할
// 때도 무기를 들고 있다. 단 폭탄술사는 던진 직후 잠시 빈손이었다가
// 다음 던지기 전에 작은 슬리퍼가 손에 다시 팝 하고 나타난다.
// 공격 포즈가 재생 중일 때는 호출 쪽에서
// 이걸 그리지 않아 무기가 하나로 이어지고, 발차기 같은 스킬 동작
// 중에는 손이 바쁘니 숨긴다. 연막 속에서도 캐릭터와 신발은 보인다.
// 방향 반전은 drawHero의 변환(hero.face)을 그대로 따른다. bob은
// 걷기·숨쉬기에 맞춰 무기가 살짝 오르내리는 양(캔버스 px)이다.
function carryWeaponPose() {
  if (!hero || state === "ready" || hero.action) return null;
  var bob = reduced
    ? 0
    : hero.moving
      ? Math.sin(hero.walkT * Math.PI * 4) * 5
      : Math.sin(timeNow * 2.2) * 2.5;
  if (currentJob === "warrior")
    return { job: "warrior", frame: "carry", bob: bob };
  if (currentJob === "mage")
    return { job: "mage", frame: "carry", bob: bob, scale: 0.92 };
  if (currentJob === "bomber")
    return {
      job: "bomber",
      frame: "carry",
      bob: bob,
      scale: 0.94,
      handScale: bomberHandScale(),
    };
  // 궁수: 시위를 당기지 않은 빛 활을 손 옆 아래로 내려 잡는다
  return {
    job: "archer",
    frame: "carry",
    gripDx: -16,
    gripDy: 34 + bob,
    scale: 0.94,
  };
}
// 코드로 그린 보랏빛 별: 시트에 무기가 없으므로 손끝에 빛나는 별을
// 붙인다. 캐릭터 앞 레이어에 그려 들고 있는 모습이 보이고, 좌표는
// 포즈 캔버스(320x276) 기준을 화면 크기로 바꿔 쓴다. 호출 쪽에서
// 이미 발밑 원점+좌우 반전+목표 방향 기울기 변환을 걸어 둔다.
function drawMageStar(pose) {
  var anchor = MAGE_STAR[pose.frame];
  if (!anchor) return;
  var k = (100 * SF) / 276; // 캔버스 px -> 화면 px
  var x = (anchor.hx + (POSE_CHAR_DX[currentChar] || 0) - 160) * k;
  var y = -(276 - anchor.hy - (pose.bob || 0)) * k;
  var pulse = reduced ? 1 : 1 + Math.sin(timeNow * 9) * 0.07;
  var r = 17 * SF * (pose.scale || 1) * pulse;
  var rot = reduced ? 0.12 : Math.sin(timeNow * 3.2) * 0.22;
  ctx.save();
  // 보랏빛 글로우 덩어리
  var glow = ctx.createRadialGradient(x, y, 2 * SF, x, y, r * 2.15);
  glow.addColorStop(0, "rgba(201,167,255,.5)");
  glow.addColorStop(0.55, "rgba(167,139,250,.22)");
  glow.addColorStop(1, "rgba(167,139,250,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "rgba(167,139,250,.98)";
  ctx.shadowBlur = 16 * SF;
  // 바깥 빛 별 -> 보랏빛 본체 -> 흰 심
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = "#c9a7ff";
  drawStarShape(x, y, r * 1.28, rot + 0.3);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#a78bfa";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2 * SF;
  drawStarShape(x, y, r, rot);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#f4efff";
  drawStarShape(x, y, r * 0.52, rot);
  ctx.fill();
  // 별 둘레를 도는 작은 반짝이
  for (var i = 0; i < 3; i++) {
    var a = (reduced ? 0.7 : timeNow * 4.2) + i * ((Math.PI * 2) / 3);
    ctx.fillStyle = i % 2 ? "#ffffff" : "#c9a7ff";
    drawStarShape(
      x + Math.cos(a) * r * 1.42,
      y + Math.sin(a) * r * 1.42,
      4.2 * SF,
      reduced ? 0 : -timeNow * 5 + i,
    );
    ctx.fill();
  }
  ctx.restore();
}
// 손에 든 폭탄슬리퍼: 장착 신발 앞쪽 위에 화난 폭탄을 얹은 모습을
// 주황빛 글로우와 함께 한 손에 붙인다. 던진 뒤 빈손(handScale 0)일 때는 아예
// 그리지 않는다. 캐릭터 앞 레이어에 그려 들고 있는 모습이
// 보이고, 좌표는 포즈 캔버스(320x276) 기준을 화면 크기로 바꿔 쓴다.
function drawBomberSlipper(pose) {
  var hand = BOMBER_HAND[pose.frame];
  if (!hand) return;
  var handScale = pose.handScale != null ? pose.handScale : bomberHandScale();
  if (handScale <= 0) return; // 던진 뒤 빈손: 폭탄은 투사체로 날아가는 중
  var k = (100 * SF) / 276; // 캔버스 px -> 화면 px
  var hx = (hand.hx + (POSE_CHAR_DX[currentChar] || 0) - 160) * k;
  var hy = -(276 - hand.hy - (pose.bob || 0)) * k;
  var h = 46 * SF * (pose.scale || 1) * (hand.scale || 1) * handScale;
  var w = (h * 391) / 512;
  // 신발이 손에 얹히고 폭탄은 그 위에 앉게 중심을 손보다 앞·위로
  // 둔다. 얼굴에 붙으면 캐릭터가 가려져서 앞쪽으로 충분히 민다.
  var cx = hx + (hand.flip ? 17 : -17) * SF;
  var cy = hy - h * 0.34;
  var pulse = reduced ? 0.92 : 0.86 + Math.sin(timeNow * 16) * 0.14;
  ctx.save();
  var glow = ctx.createRadialGradient(cx, cy, 4 * SF, cx, cy, h * 0.62);
  glow.addColorStop(0, "rgba(255,157,60," + 0.4 * pulse + ")");
  glow.addColorStop(0.55, "rgba(255,157,60," + 0.18 * pulse + ")");
  glow.addColorStop(1, "rgba(255,157,60,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, h * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawBombOnSlipper(
    cx,
    cy,
    h,
    hand.rot * 0.35,
    !hand.flip,
    "rgba(255,157,60,.98)",
    currentSlipper,
  );
  // 손에 다시 나타나는 팝 순간에만 작은 반짝이가 둘레에 튄다
  if (hero && hero.bomberPopT > 0 && !reduced) {
    var popT = 1 - hero.bomberPopT / BOMBER_POP_DUR;
    ctx.save();
    for (var pi = 0; pi < 4; pi++) {
      var pa = pi * (Math.PI / 2) + 0.5;
      var pr = w * (0.34 + popT * 0.3);
      ctx.globalAlpha = 0.9 * (1 - popT);
      ctx.fillStyle = pi % 2 ? "#ffffff" : "#ff9d3c";
      drawStarShape(
        cx + Math.cos(pa) * pr,
        cy + Math.sin(pa) * pr * 0.72,
        (5.5 - popT * 2.5) * SF,
        timeNow * 7 + pi,
      );
      ctx.fill();
    }
    ctx.restore();
  }
}
// 코드로 그린 빛 활: 시트에 무기가 없으므로 민트빛 활대+시위만으로
// 활을 그린다. 캐릭터 얼굴 뒤 레이어에 그려 활이 얼굴을 가리지
// 않게 한다(평소 들고 있을 때와 공격 포즈 모두). 앞손 주먹 바로
// 앞에 활대 가운데가 오고, 활 끝은 주먹 높이 위아래로 벌어지며,
// 시위는 뒷손까지 당겨진다. 좌표는
// 포즈 캔버스(320x276) 기준을 화면 크기로 바꿔 쓴다. 호출 쪽에서
// 이미 발밑 원점+좌우 반전+목표 방향 기울기 변환을 걸어 둔다.
function drawLightBow(pose) {
  var k = (100 * SF) / 276; // 캔버스 px -> 화면 px
  // 평소 들고 있을 때는 gripDx/gripDy만큼 손 옆 아래로 내려 잡는다
  var gripX = (ARCHER_BOW_GRIP_X[currentChar] || 204) + (pose.gripDx || 0);
  var cy = (ARCHER_BOW_CY[currentChar] || 144) + (pose.gripDy || 0);
  var bs = pose.scale || 1; // 직업 스킬 때는 빛 활이 조금 더 크다
  var tipX = (gripX + 4 - 160) * k;
  var midY = -(276 - cy) * k;
  var topY = midY - 84 * k * bs;
  var botY = midY + 84 * k * bs;
  var pullX = tipX + (ARCHER_BOW_PULL[pose.frame] || 0) * k * bs;
  var pullY = midY + 4 * k; // 뒷손이 앞손보다 살짝 아래
  var pulse = reduced ? 0.92 : 0.86 + Math.sin(timeNow * 18) * 0.14;
  ctx.save();
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(46,230,168,.95)";
  ctx.shadowBlur = 15 * SF;
  // 시위: 활 끝에서 당긴 뒷손 위치까지
  ctx.globalAlpha = 0.95 * pulse;
  ctx.strokeStyle = "#d9fff1";
  ctx.lineWidth = 1.9 * SF;
  ctx.beginPath();
  ctx.moveTo(tipX, topY);
  ctx.lineTo(pullX, pullY);
  ctx.lineTo(tipX, botY);
  ctx.stroke();
  // 활대: 앞손 앞쪽으로 볼록한 빛줄기 (굵은 글로우 -> 민트 -> 흰 심)
  var bowPath = function () {
    ctx.beginPath();
    ctx.moveTo(tipX, topY);
    ctx.quadraticCurveTo(tipX + 48 * k * bs, midY, tipX, botY);
  };
  ctx.globalAlpha = 0.42 * pulse;
  ctx.strokeStyle = "#2ee6a8";
  ctx.lineWidth = 8.5 * SF;
  bowPath();
  ctx.stroke();
  ctx.globalAlpha = pulse;
  ctx.lineWidth = 3.8 * SF;
  bowPath();
  ctx.stroke();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.6 * SF;
  bowPath();
  ctx.stroke();
  // 손잡이·활 끝 반짝이
  ctx.fillStyle = "#a7f3d0";
  drawStarShape(
    tipX + 24 * k * bs,
    midY,
    6.5 * SF * bs,
    reduced ? 0 : timeNow * 6,
  );
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  drawStarShape(tipX, topY, 5 * SF, reduced ? 0 : -timeNow * 5);
  ctx.fill();
  drawStarShape(tipX, botY, 5 * SF, reduced ? 0 : timeNow * 5);
  ctx.fill();
  ctx.restore();
}
// 코드로 그린 금빛 왕슬리퍼: 시트에 무기가 없으므로 고른 슬리퍼
// 디자인을 캐릭터 키(100*SF)보다 크게 키우고 금빛 글로우+왕관을
// 입혀 두 손 위치에 붙인다. 자동 휘두르기·직업 스킬 내려찍기 모두
// 같은 크기 기준을 쓰고(직업 스킬은 pose.scale만큼 더 크다).
// 캐릭터 앞 레이어(가장 위쪽)에 그려 들고 있는 모습이 보이게 하고,
// 손이 닿는 지점은 슬리퍼 길이 비례로 유지한다. 좌표는 포즈
// 캔버스(320x292) 기준을 화면 크기로 바꿔 쓰고, 호출 쪽 변환
// (발밑 원점+반전+기울기)을 그대로 따른다.
function drawWarriorSlipper(pose) {
  var hand = WARRIOR_HAND[pose.frame];
  if (!hand) return;
  var k = (100 * SF) / 276; // 캔버스 px -> 화면 px
  var hx = (hand.hx - 160) * k;
  var hy = -(292 - hand.hy - (pose.bob || 0)) * k;
  // 길이 292*k ≈ 106*SF로 캐릭터 키(100*SF)보다 길다.
  // '왕슬리퍼 더 크게' 카드를 쌓으면 범위만 커지고 슬리퍼는 그대로라
  // 어색하므로, 슬리퍼도 범위 성장의 절반만큼
  // 같이 커진다(상한 1.7배에서 약 1.35배). 땅찍기처럼 원래 큰 포즈와
  // 겹쳐도 화면을 다 가리지 않게 전체 배율에 상한을 둔다.
  var grow = 1 + (warriorSizeMul() - 1) * 0.5;
  var w = 292 * k * Math.min(1.62, (pose.scale || 1) * grow),
    h = (w * 236) / 432;
  // 뒤꿈치가 손에 오도록 중심을 발가락 쪽으로 밀어 둔다. 예전보다
  // 더 밀어서 큰 슬리퍼가 얼굴·몸을 덮어 캐릭터가 사라져 보이지
  // 않게 한다(내려찍기 프레임 4만 땅에 닿는 위치를 유지).
  var push = pose.frame === 4 ? 0.26 : 0.34;
  var cx = hx + Math.cos(hand.rot) * w * push;
  var cy = hy + Math.sin(hand.rot) * w * push;
  var pulse = reduced ? 0.92 : 0.86 + Math.sin(timeNow * 18) * 0.14;
  ctx.save();
  // 금빛 글로우 덩어리
  var glow = ctx.createRadialGradient(cx, cy, 4 * SF, cx, cy, w * 0.72);
  glow.addColorStop(0, "rgba(255,210,62," + 0.38 * pulse + ")");
  glow.addColorStop(0.55, "rgba(255,210,62," + 0.16 * pulse + ")");
  glow.addColorStop(1, "rgba(255,210,62,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 1; // 앞 레이어라 들고 있는 모습이 또렷하게
  drawSlipperDesign(
    cx,
    cy,
    w,
    hand.rot,
    currentSlipper,
    "rgba(255,210,62,.98)",
    1,
    true,
  );
  ctx.restore();
  // 뒤꿈치 위 작은 왕관 (왕슬리퍼 표시)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(hand.rot);
  ctx.fillStyle = "#ffd23e";
  ctx.strokeStyle = "#1b1b18";
  ctx.lineWidth = 2 * SF;
  ctx.beginPath();
  var kx = -w * 0.38,
    ky = -h * 0.3,
    kw = Math.max(13 * SF, w * 0.075);
  ctx.moveTo(kx - kw, ky + kw * 0.55);
  ctx.lineTo(kx - kw * 0.85, ky - kw * 0.5);
  ctx.lineTo(kx - kw * 0.3, ky + kw * 0.05);
  ctx.lineTo(kx, ky - kw * 0.75);
  ctx.lineTo(kx + kw * 0.3, ky + kw * 0.05);
  ctx.lineTo(kx + kw * 0.85, ky - kw * 0.5);
  ctx.lineTo(kx + kw, ky + kw * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 발가락 끝 반짝이
  ctx.fillStyle = "#ffffff";
  drawStarShape(w * 0.48, -h * 0.2, 6.5 * SF, reduced ? 0 : timeNow * 6);
  ctx.fill();
  ctx.fillStyle = "#ffd23e";
  drawStarShape(w * 0.3, -h * 0.55, 5 * SF, reduced ? 0 : -timeNow * 5);
  ctx.fill();
  ctx.restore();
}
// 회전 베기 궤적: 캐릭터 회전과 같은 angle을 써서 금빛 호가
// 왕슬리퍼 뒤쪽으로 남는다. (동그라미 잔영은 없이 호 잔영만)
function drawWarriorWhirlTrail(pose) {
  var cx = hero.x,
    cy = heroCenterY() + 4 * SF;
  var alpha = reduced ? 0.55 : 0.35 + Math.sin(pose.progress * Math.PI) * 0.65;
  ctx.save();
  ctx.lineCap = "round";
  ctx.globalAlpha = alpha * 0.5;
  ctx.strokeStyle = "rgba(255,210,62,.95)";
  ctx.lineWidth = 11 * SF;
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy,
    144 * SF,
    104 * SF,
    0,
    pose.angle - pose.dir * 2.05,
    pose.angle,
    pose.dir < 0,
  );
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.95;
  ctx.strokeStyle = "rgba(255,248,214,.95)";
  ctx.lineWidth = 4 * SF;
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy,
    132 * SF,
    94 * SF,
    0,
    pose.angle - pose.dir * 1.45,
    pose.angle,
    pose.dir < 0,
  );
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.65;
  ctx.strokeStyle = "rgba(255,210,62,.9)";
  ctx.lineWidth = 3 * SF;
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy,
    108 * SF,
    76 * SF,
    0,
    pose.angle - pose.dir * 1.8,
    pose.angle,
    pose.dir < 0,
  );
  ctx.stroke();
  ctx.restore();
}
// 회전 베기 왕슬리퍼: 캐릭터 손에서 떨어져 따로 도는 게 아니라
// 몸 중심을 축으로 앞/뒤를 오가며 함께 돈다. 앞쪽에서는 크게,
// 뒤쪽에서는 캐릭터 뒤에 작게 그려 깊이가 보인다.
function drawWarriorWhirlSlipper(pose) {
  var toeFace = pose.side >= 0 ? 1 : -1;
  var cx = hero.x + pose.side * 80 * SF;
  var cy = heroCenterY() + pose.depth * 62 * SF + 2 * SF;
  var grow = 0.94 + Math.sin(pose.progress * Math.PI) * 0.06;
  var w =
    158 *
    SF *
    (0.74 + Math.abs(pose.side) * 0.26) *
    (1 + pose.depth * 0.08) *
    grow;
  var h = (w * 236) / 432;
  var rot = pose.depth * 0.62 * toeFace;
  ctx.save();
  var glow = ctx.createRadialGradient(cx, cy, 4 * SF, cx, cy, w * 0.72);
  glow.addColorStop(0, "rgba(255,210,62,.42)");
  glow.addColorStop(0.55, "rgba(255,210,62,.18)");
  glow.addColorStop(1, "rgba(255,210,62,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawSlipperDesign(
    cx,
    cy,
    w,
    rot,
    pose.design,
    "rgba(255,210,62,.98)",
    1,
    toeFace > 0,
  );
  // 뒤꿈치 위 왕관 + 발가락 끝 반짝이
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = "#ffd23e";
  ctx.strokeStyle = "#1b1b18";
  ctx.lineWidth = 2 * SF;
  var kx = -toeFace * w * 0.38,
    ky = -h * 0.3;
  var kw = Math.max(13 * SF, w * 0.075);
  ctx.beginPath();
  ctx.moveTo(kx - kw, ky + kw * 0.55);
  ctx.lineTo(kx - kw * 0.85, ky - kw * 0.5);
  ctx.lineTo(kx - kw * 0.3, ky + kw * 0.05);
  ctx.lineTo(kx, ky - kw * 0.75);
  ctx.lineTo(kx + kw * 0.3, ky + kw * 0.05);
  ctx.lineTo(kx + kw * 0.85, ky - kw * 0.5);
  ctx.lineTo(kx + kw, ky + kw * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  drawStarShape(
    toeFace * w * 0.48,
    -h * 0.2,
    7 * SF,
    reduced ? 0 : timeNow * 7,
  );
  ctx.fill();
  ctx.restore();
}
function heroFrameName() {
  if (hero.hitT > 0) return hero.hitT > 0.2 ? "hit-1" : "hit-2";
  if (hero.action) {
    var act = hero.action;
    var frames = HERO_FRAMES[skillDef(act.kind).frames];
    var idx = Math.min(
      frames.length - 1,
      Math.floor((act.t / skillDef(act.kind).dur) * frames.length),
    );
    return frames[idx];
  }
  if (hero.moving) return HERO_FRAMES.walk[Math.floor(hero.walkT / 0.125) % 4];
  if (state === "ready")
    return HERO_FRAMES.wave[Math.floor(timeNow / 0.38) % 2];
  return HERO_FRAMES.idle[Math.floor(hero.idleT / 0.44) % 2];
}
// Ult transformation aura, drawn behind the unchanged sprite while
// the wings are out: glowing ground ring, soft flame-like lobes and
// a dashed halo. Colours follow the hero palette (brown gold/lime,
// silver lavender/mint, boy blue/green, blonde pink/gold). Kept
// translucent and close to the body so monsters stay readable;
// reduced-motion freezes the pulse/sway. (Wings are separate, below.)
// Wings from the uploaded sheet (up/down flap frames): they burst
// open whenever any job's ultimate is cast (never at Lv.5 itself),
// flap hard while the moment plays out, then fold
// away as it ends (ultWingT envelope, wingDur per trigger). Anchored
// to the hero's back centre behind the sprite, mirrored with her
// facing direction. A glow in the job's light colour (mage: her own
// palette star colour, matching her per-character ult) halos the
// wings so they read as part of that ult. Reduced-motion holds the
// raised frame and softens the unfold.
function drawWings(pose) {
  if (ultWingT >= wingDur) return;
  var flapDown = !reduced && Math.floor(ultWingT * 7) % 2 === 1;
  var img =
    imgCache["assets/wings/wing-" + (flapDown ? "down" : "up") + ".webp"];
  if (!img || !img.complete || img.naturalWidth === 0) return;
  var w = 176 * SF,
    h = (w * 380) / 580;
  // envelope: snap open with a slight overshoot, hold, fold + fade out
  var openT = reduced ? 0.3 : 0.2,
    foldT = 0.35;
  var pop, alpha;
  if (ultWingT < openT) {
    var ot = ultWingT / openT;
    pop = 0.45 + 0.63 * (1 - Math.pow(1 - ot, 3)); // ease-out to 1.08
    alpha = Math.min(1, ot * 2.2);
  } else if (ultWingT > wingDur - foldT) {
    var ft = (ultWingT - (wingDur - foldT)) / foldT;
    pop = 1 - 0.38 * ft * ft;
    alpha = 1 - ft;
  } else {
    pop = 1.08 - 0.08 * Math.min(1, (ultWingT - openT) / 0.16);
    alpha = 1;
  }
  var glow = currentJob === "mage" ? pal().star : jobDef().color;
  ctx.save();
  ctx.globalAlpha = alpha;
  // Front-facing wings on a side-view hero: anchor low at shoulder-blade
  // level (not head level) and tuck slightly behind her, opposite her
  // facing direction, so the roots read as attached to her back.
  var wingFace = pose && pose.whirl ? pose.face : hero.face;
  ctx.translate(hero.x - wingFace * 10 * SF, hero.y - 38 * SF);
  if (pose && pose.whirl) ctx.rotate(pose.tilt);
  ctx.scale((pose && pose.whirl ? pose.scaleX : hero.face) * pop, pop);
  // job-coloured halo behind the wings
  var halo = ctx.createRadialGradient(
    0,
    -h * 0.32,
    4 * SF,
    0,
    -h * 0.32,
    w * 0.56,
  );
  halo.addColorStop(0, glow);
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = alpha * 0.4;
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.32, w * 0.56, h * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 22 * SF;
  ctx.drawImage(img, -w / 2, (-h * 226) / 380, w, h);
  ctx.restore();
}
function drawAura(pose) {
  if (ultWingT >= wingDur) return;
  var P = pal();
  var cx = hero.x,
    baseY = hero.y,
    cy = hero.y - 48 * SF;
  var pulse = reduced ? 0 : Math.sin(timeNow * 3.2) * 0.06;
  var burst = transformT < 0.9 ? 1 - transformT / 0.9 : 0;
  ctx.save();
  // ground ring
  var rx = (54 + burst * 78) * SF * (1 + pulse);
  ctx.globalAlpha = 0.16 + burst * 0.25;
  ctx.fillStyle = P.lightRing;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 2, rx, rx * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = P.starRing;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 2, rx, rx * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = P.lightRing;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 2, rx * 0.72, rx * 0.72 * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();
  // soft flame-like lobes rising around the body
  for (var li = -2; li <= 2; li++) {
    var xoff = li * 17 * SF;
    var lh = (82 - Math.abs(li) * 14) * SF * (1 + pulse + burst * 0.55);
    var lw = 17 * SF;
    var sway = reduced ? 0 : Math.sin(timeNow * 4 + li * 1.3) * 4.5 * SF;
    var grad = ctx.createLinearGradient(0, baseY, 0, baseY - lh);
    var c0 = li % 2 === 0 ? P.starRing : P.lightRing;
    grad.addColorStop(0, c0.replace(/,[\d.]+\)$/, ",.34)"));
    grad.addColorStop(0.65, c0.replace(/,[\d.]+\)$/, ",.15)"));
    grad.addColorStop(1, c0.replace(/,[\d.]+\)$/, ",0)"));
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx + xoff - lw, baseY - 2);
    ctx.quadraticCurveTo(
      cx + xoff - lw * 0.55,
      baseY - lh * 0.55,
      cx + xoff + sway,
      baseY - lh,
    );
    ctx.quadraticCurveTo(
      cx + xoff + lw * 0.55,
      baseY - lh * 0.55,
      cx + xoff + lw,
      baseY - 2,
    );
    ctx.closePath();
    ctx.fill();
  }
  // dashed halo ring around the upper body
  ctx.globalAlpha = 0.38 + burst * 0.3;
  ctx.strokeStyle = P.starRing;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 9]);
  ctx.lineDashOffset = reduced ? 0 : -timeNow * 20;
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy,
    47 * SF * (1 + pulse),
    57 * SF * (1 + pulse),
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}
function drawAuraFront() {
  if (ultWingT >= wingDur) return;
  var P = pal();
  var cy = hero.y - 48 * SF;
  ctx.save();
  for (var i = 0; i < 3; i++) {
    var a = (reduced ? 0.6 : timeNow * 1.7) + i * ((Math.PI * 2) / 3);
    ctx.globalAlpha = reduced ? 0.5 : 0.72;
    ctx.fillStyle = i % 2 ? P.light : P.star;
    if (currentChar === "blonde") {
      // pink/gold hearts orbit her instead of stars
      drawHeartShape(
        hero.x + Math.cos(a) * 49 * SF,
        cy + Math.sin(a) * 55 * SF,
        7.5 * SF,
        reduced ? 0 : Math.sin(timeNow * 2.6 + i) * 0.25,
      );
    } else {
      drawStarShape(
        hero.x + Math.cos(a) * 49 * SF,
        cy + Math.sin(a) * 55 * SF,
        6.5 * SF,
        reduced ? 0 : timeNow * 3 + i,
      );
      ctx.fill();
    }
  }
  ctx.restore();
}
// ---------- 방어 스킬 그림 ----------
// 장착한 신발 그림(drawSlipperDesign)을 그대로 크게 써서, 방패·
// 회전방패·순간이동 잔상이 전부 신발로 읽히게 하고, 연막 가장자리
// 에도 신발이 삐죽 나와 폭탄술사 스킬로 읽히게 한다.
function defenseFade(def) {
  // 짧은 방어(전사 돌진 0.42초)는 페이드가 길면 신발이 대부분
  // 반투명하게 보여 아예 안 보이는 것처럼 느껴진다. 지속시간에
  // 비례해 짧게 켜고 끄고, 중간 구간은 완전히 불투명하게 둔다.
  var fadeIn = Math.min(1, def.t / Math.min(0.12, def.dur * 0.12));
  var fadeOut = Math.min(
    1,
    Math.max(0, def.dur - def.t) / Math.min(0.2, def.dur * 0.25),
  );
  return Math.max(0, Math.min(fadeIn, fadeOut));
}
function drawDefenseCrown(cx, cy, kw) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#ffd23e";
  ctx.strokeStyle = "#1b1b18";
  ctx.lineWidth = 2 * SF;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-kw, kw * 0.55);
  ctx.lineTo(-kw * 0.85, -kw * 0.5);
  ctx.lineTo(-kw * 0.3, kw * 0.05);
  ctx.lineTo(0, -kw * 0.78);
  ctx.lineTo(kw * 0.3, kw * 0.05);
  ctx.lineTo(kw * 0.85, -kw * 0.5);
  ctx.lineTo(kw, kw * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ff4d6d";
  ctx.beginPath();
  ctx.arc(0, kw * 0.3, kw * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function drawDefenseGround() {
  if (!hero || !hero.defense || state !== "playing") return;
  var def = hero.defense;
  var alpha = defenseFade(def);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (def.job === "bomber") {
    ctx.restore();
    if (!def.burst)
      drawSmokeBombLanding(def); // 떨어질 자리 링 + 그림자
    else drawSmokeCloud(false); // 캐릭터 뒤쪽 연막 뭉게구름
    return;
  }
  if (def.job === "archer") {
    var isArcher = true;
    ctx.fillStyle = isArcher ? "rgba(46,230,168,.10)" : "rgba(255,157,60,.12)";
    ctx.beginPath();
    ctx.ellipse(
      hero.x,
      hero.y - 4,
      def.radius,
      def.radius * 0.72,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.strokeStyle = isArcher ? "rgba(46,230,168,.9)" : "rgba(255,157,60,.95)";
    ctx.lineWidth = 3.2 * SF;
    ctx.setLineDash([11 * SF, 8 * SF]);
    ctx.lineDashOffset = reduced ? 0 : -timeNow * (isArcher ? 46 : 24);
    ctx.beginPath();
    ctx.ellipse(
      hero.x,
      hero.y - 4,
      def.radius,
      def.radius * 0.72,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = alpha * 0.55;
    ctx.strokeStyle = isArcher ? "#a7f3d0" : "#ffd23e";
    ctx.lineWidth = 1.8 * SF;
    ctx.beginPath();
    ctx.ellipse(
      hero.x,
      hero.y - 4,
      def.radius * 0.78,
      def.radius * 0.78 * 0.72,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  } else if (def.job === "mage") {
    ctx.strokeStyle = pal().lightRing;
    ctx.lineWidth = 3 * SF;
    ctx.setLineDash([8 * SF, 7 * SF]);
    ctx.lineDashOffset = reduced ? 0 : -timeNow * 34;
    ctx.beginPath();
    ctx.ellipse(hero.x, hero.y - 3, 52 * SF, 17 * SF, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (def.job === "warrior") {
    ctx.fillStyle = "rgba(255,210,62,.16)";
    ctx.beginPath();
    ctx.ellipse(
      hero.x + def.dx * 44 * SF,
      hero.y - 3 + def.dy * 22 * SF,
      62 * SF,
      24 * SF,
      Math.atan2(def.dy, def.dx),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();
}
function drawArcherOrbit(frontPass) {
  var def = hero.defense;
  var alpha = defenseFade(def);
  if (alpha <= 0) return;
  for (var i = 0; i < 3; i++) {
    var a = def.angle + i * ((Math.PI * 2) / 3);
    var depth = Math.sin(a);
    if (depth >= 0 !== !!frontPass) continue;
    var x = hero.x + Math.cos(a) * def.radius;
    var y = heroCenterY() + depth * def.radius * 0.72;
    var w = 58 * SF * (0.82 + (depth + 1) * 0.14);
    ctx.save();
    ctx.globalAlpha = alpha * (depth >= 0 ? 1 : 0.72);
    var glow = ctx.createRadialGradient(x, y, 3 * SF, x, y, w * 0.72);
    glow.addColorStop(0, "rgba(46,230,168,.42)");
    glow.addColorStop(0.58, "rgba(46,230,168,.16)");
    glow.addColorStop(1, "rgba(46,230,168,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, w * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = alpha * (depth >= 0 ? 1 : 0.78);
    drawSlipperDesign(
      x,
      y,
      w,
      a + Math.PI / 2,
      def.design,
      "rgba(46,230,168,.98)",
      1,
      Math.cos(a) >= 0,
    );
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ffffff";
    drawStarShape(
      x + w * 0.34,
      y - w * 0.3,
      6 * SF,
      reduced ? 0 : timeNow * 7 + i,
    );
    ctx.fill();
    ctx.restore();
  }
}
// 전사 방패돌진 그림: 수직으로 세운 왕슬리퍼 + 금빛 방패판.
// 큰 방패를 손에 든 모습이라 방패 높이를 캐릭터 키(머리끝~발밑,
// 약 94*SF)에 맞추고, 어느 방향으로 돌진해도 몸 옆 앞쪽에 세워
// 캐릭터를 덮지 않는다. 위/아래 돌진에서 방패를 몸 위·아래에
// 두면 캐릭터가 방패와 글자에 가려 사라져 보였다(PC 키보드
// 위쪽 돌진에서 특히). 방향은 바닥 빛·궤적·이동으로 읽힌다.
function drawWarriorShield() {
  var def = hero.defense;
  var alpha = defenseFade(def);
  if (alpha <= 0) return;
  var pop = reduced ? 1 : 0.9 + 0.1 * Math.min(1, def.t / 0.1);
  var side = def.dx > 0.18 ? 1 : def.dx < -0.18 ? -1 : hero.face;
  var cx = hero.x + side * Math.max(54, Math.abs(def.dx) * 68) * SF;
  var cy = hero.y - 47 * SF; // 방패 중심 = 캐릭터 키의 절반 높이
  // 슬리퍼를 화면에서 수직으로 세워 방패처럼 앞을 막는다: 어느
  // 방향으로 돌진해도 발가락이 위로 서고, 밑창이 몸 반대쪽을
  // 향하게 뒤집는다. 그림 안 여백까지 감안한 길이라 보이는
  // 높이가 캐릭터 키와 같아진다.
  var w = 104 * SF * pop;
  var slipperFlip = side > 0;
  var slipperRot = slipperFlip ? -Math.PI / 2 : Math.PI / 2;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(slipperFlip ? 1 : -1, 1);
  // 금빛 방패판: 세운 슬리퍼 뒤에 깔리는 세로 방패. 위아래 끝이
  // 머리끝·발밑과 같은 높이에 오게 캐릭터 키만큼만 세운다.
  var shieldGrad = ctx.createLinearGradient(-32 * SF, 0, 38 * SF, 0);
  shieldGrad.addColorStop(0, "rgba(255,210,62,.16)");
  shieldGrad.addColorStop(0.62, "rgba(255,210,62,.36)");
  shieldGrad.addColorStop(1, "rgba(255,248,214,.54)");
  ctx.fillStyle = shieldGrad;
  ctx.strokeStyle = "rgba(255,210,62,.98)";
  ctx.lineWidth = 4 * SF;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(13 * SF, -47 * SF);
  ctx.quadraticCurveTo(38 * SF, -28 * SF, 36 * SF, 0);
  ctx.quadraticCurveTo(38 * SF, 28 * SF, 13 * SF, 47 * SF);
  ctx.quadraticCurveTo(-22 * SF, 35 * SF, -30 * SF, 0);
  ctx.quadraticCurveTo(-22 * SF, -35 * SF, 13 * SF, -47 * SF);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineWidth = 2 * SF;
  ctx.beginPath();
  ctx.moveTo(10 * SF, -39 * SF);
  ctx.quadraticCurveTo(28 * SF, -23 * SF, 26 * SF, 0);
  ctx.quadraticCurveTo(28 * SF, 23 * SF, 10 * SF, 39 * SF);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = alpha;
  drawSlipperDesign(
    cx,
    cy,
    w,
    slipperRot,
    def.design,
    "rgba(255,210,62,.98)",
    1,
    slipperFlip,
  );
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = alpha;
  // 왕관(왕슬리퍼 표시)은 세운 슬리퍼 위쪽 끝에 얹어 붙인다.
  // 떨어져 떠 있으면 캐릭터 앞에 왕관만 있는 것처럼 보인다.
  drawDefenseCrown(cx, cy - w * 0.42, Math.max(13 * SF, w * 0.1));
  ctx.fillStyle = "#ffffff";
  drawStarShape(
    cx + side * 38 * SF,
    cy - w * 0.28,
    8 * SF,
    reduced ? 0 : timeNow * 8,
  );
  ctx.fill();
  ctx.restore();
}
function drawDefenseBack() {
  if (!hero || !hero.defense || state !== "playing") return;
  if (hero.defense.job === "archer") drawArcherOrbit(false);
  // 전사 방패는 몸 옆에 세우므로 방향과 상관없이 앞 레이어에서
  // 그린다(drawDefenseFront). 몸 뒤에 그리면 위쪽 돌진 때
  // 캐릭터에 가려 신발이 안 보였다.
}
function drawDefenseFront() {
  if (!hero || !hero.defense || state !== "playing") return;
  var def = hero.defense;
  var alpha = defenseFade(def);
  if (alpha <= 0) return;
  if (def.job === "archer") {
    drawArcherOrbit(true);
    return;
  }
  if (def.job === "warrior") {
    drawWarriorShield();
    return;
  }
  if (def.job === "mage") {
    var P = pal();
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = P.lightRing;
    ctx.lineWidth = 3.2 * SF;
    ctx.setLineDash([9 * SF, 7 * SF]);
    ctx.lineDashOffset = reduced ? 0 : -timeNow * 42;
    ctx.beginPath();
    ctx.ellipse(hero.x, heroCenterY(), 54 * SF, 62 * SF, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (var i = 0; i < 4; i++) {
      var a = (reduced ? 0.7 : timeNow * 4.6) + i * (Math.PI / 2);
      ctx.fillStyle = i % 2 ? "#ffffff" : P.light;
      drawStarShape(
        hero.x + Math.cos(a) * 54 * SF,
        heroCenterY() + Math.sin(a) * 62 * SF,
        7 * SF,
        reduced ? 0 : -timeNow * 6 + i,
      );
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = alpha * 0.88;
    drawSlipperDesign(
      hero.x + hero.face * 42 * SF,
      hero.y - 24 * SF,
      54 * SF,
      hero.face * -0.22,
      def.design,
      P.lightRing,
      1,
      hero.face > 0,
    );
    ctx.restore();
    return;
  }
  if (def.job === "bomber") {
    if (!def.burst)
      drawSmokeBombThrow(def); // 바닥으로 날아가는 폭탄
    else drawSmokeCloud(true); // 앞쪽 연기 자락만 옅게 (캐릭터는 보인다)
  }
}
// 던져진 연막폭탄의 지금 자리: 손 높이에서 발 앞 바닥으로
// 포물선을 그리며 떨어진다. 얼굴 그림이라 빙글 돌리지 않고
// 떨어지는 쪽으로 기울며 살짝 흔들린다. 바닥에 닿은 뒤 짧은
// 찰나에는 찌그러졌다가(squash) 펑 터진다.
function smokeBombPos(def) {
  var fp = Math.min(1, def.t / Math.max(0.01, def.flightDur));
  var lx = def.x,
    ly = def.y - 18 * SF; // 바닥에 앉은 폭탄 중심
  var x = def.sx + (lx - def.sx) * (1 - Math.pow(1 - fp, 2));
  var y =
    def.sy +
    (ly - def.sy) * Math.pow(fp, 1.55) -
    Math.sin(fp * Math.PI) * (reduced ? 8 : 30) * SF;
  var settle =
    def.t > def.flightDur
      ? Math.min(
          1,
          (def.t - def.flightDur) /
            Math.max(0.01, def.throwDur - def.flightDur),
        )
      : 0;
  if (settle > 0) {
    x = lx;
    y = ly;
  }
  return {
    x: x,
    y: y,
    fp: fp,
    settle: settle,
    h: (50 + fp * 10) * SF,
    rot: reduced
      ? def.dx * 0.12
      : def.dx * (-0.3 + fp * 0.62) + Math.sin(def.t * 22) * 0.07,
    squash: settle > 0 && !reduced ? 1 - Math.sin(settle * Math.PI) * 0.24 : 1,
  };
}
// 떨어질 자리 표시: 바닥 링이 좁아지며 착지를 예고하고, 폭탄
// 그림자가 다가올수록 진해지고 커져 높이가 읽힌다.
function drawSmokeBombLanding(def) {
  var bp = smokeBombPos(def);
  var alpha = 1; // 던지는 폭탄·착지 링은 처음부터 또렷하게
  ctx.save();
  ctx.globalAlpha = alpha;
  var ringR = (58 - bp.fp * 24) * SF;
  ctx.strokeStyle = "rgba(207,200,232,.9)";
  ctx.lineWidth = 2.6 * SF;
  ctx.setLineDash([8 * SF, 6 * SF]);
  ctx.lineDashOffset = reduced ? 0 : -timeNow * 30;
  ctx.beginPath();
  ctx.ellipse(def.x, def.y, ringR, ringR * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  var heightFrac = Math.max(
    0,
    Math.min(1, (def.y - 18 * SF - bp.y) / (64 * SF)),
  );
  ctx.fillStyle = "rgba(8,6,18," + (0.42 - heightFrac * 0.2).toFixed(3) + ")";
  ctx.beginPath();
  ctx.ellipse(
    bp.x,
    def.y,
    (30 - heightFrac * 11) * SF,
    (9 - heightFrac * 3.5) * SF,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();
}
function drawSmokeBombThrow(def) {
  var bp = smokeBombPos(def);
  var alpha = 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(bp.x, bp.y);
  if (bp.squash !== 1) ctx.scale(2 - bp.squash, bp.squash);
  drawBombOnSlipper(
    0,
    0,
    bp.h,
    bp.rot,
    def.dx < 0,
    "rgba(207,200,232,.98)",
    def.design,
  );
  ctx.restore();
}
// 연막폭탄 연기: 터뜨린 자리에 뭉게구름이 깔린다. 뒤쪽 구름은
// 캐릭터 뒤에 진하게, 앞쪽 자락은 가장자리에만 옅게 그려서
// 숨어 있어도 플레이어가 캐릭터를 놓치지 않게 한다.
function drawSmokeCloud(frontPass) {
  var def = hero.defense;
  var alpha = defenseFade(def);
  if (alpha <= 0) return;
  // 연막 나이는 터진 순간부터 잰다(던지는 시간은 빼고)
  var growT = Math.min(1, Math.max(0, def.t - (def.throwDur || 0)) / 0.35);
  var grow = 0.35 + 0.65 * (1 - Math.pow(1 - growT, 3));
  var R = def.radius * grow;
  var cx = def.x,
    cy = def.y - 30 * SF;
  var n = frontPass ? 10 : 16;
  ctx.save();
  for (var i = 0; i < n; i++) {
    // 황금각으로 흩뿌려 매 프레임 같은 자리에 같은 구름이 앉는다
    var a = i * 2.399 + (frontPass ? 1.1 : 0);
    var frac = frontPass ? 0.72 + (i % 3) * 0.13 : Math.sqrt((i + 0.5) / n);
    var drift = reduced ? 0 : Math.sin(timeNow * 0.9 + i * 1.7) * 9 * SF;
    var px = cx + Math.cos(a) * R * frac + drift;
    var py =
      cy +
      Math.sin(a) * R * 0.62 * frac +
      (reduced ? 0 : Math.cos(timeNow * 0.7 + i * 2.3) * 5 * SF);
    var pr =
      (30 + (i % 4) * 8) *
      SF *
      grow *
      (reduced ? 1 : 1 + Math.sin(timeNow * 1.6 + i) * 0.07);
    var tone =
      i % 3 === 0 ? "230,224,255" : i % 3 === 1 ? "207,200,232" : "168,160,200";
    var pa = alpha * (frontPass ? 0.3 : 0.52);
    var grad = ctx.createRadialGradient(
      px,
      py - pr * 0.25,
      pr * 0.15,
      px,
      py,
      pr,
    );
    grad.addColorStop(0, "rgba(" + tone + "," + pa.toFixed(3) + ")");
    grad.addColorStop(
      0.72,
      "rgba(" + tone + "," + (pa * 0.72).toFixed(3) + ")",
    );
    grad.addColorStop(1, "rgba(" + tone + ",0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(px, py, pr, pr * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (frontPass) {
    // 연막 가장자리에 장착 신발이 삐죽 나와 있다
    ctx.globalAlpha = alpha * 0.92;
    drawSlipperDesign(
      cx + R * 0.58,
      def.y - 8 * SF,
      46 * SF,
      -0.16,
      def.design,
      "rgba(207,200,232,.95)",
      1,
      true,
    );
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
function drawHero() {
  var h = 100 * SF;
  // 직업 공격 포즈 중에는 포즈 시트 프레임(320 캔버스)을 목표 방향으로
  // 반전+기울여 그리고, 그 외에는 기존 캐릭터 시트를 그대로 쓴다.
  // 빛 무기(빛 활/금빛 왕슬리퍼/보랏빛 별/주황빛 폭탄)도 같은
  // 변환을 따른다. 전사 회전 베기는 옆모습/앞모습/뒷모습 프레임을
  // 각도에 맞춰 잇는다.
  var pose = archerPose() || warriorPose() || magePose() || bomberPose();
  drawShadow(hero.x, hero.y, pose && pose.whirl ? 92 * SF : 76 * SF);
  // 장착한 신발: 발밑에 신발 색 빛 링 + 반짝이
  var wornShoe = equippedCosmetic("shoe");
  if (wornShoe) {
    ctx.save();
    ctx.globalAlpha = reduced ? 0.75 : 0.6 + 0.25 * Math.sin(timeNow * 6);
    ctx.strokeStyle = wornShoe.color;
    ctx.lineWidth = 3 * SF;
    ctx.beginPath();
    ctx.ellipse(hero.x, hero.y - 2, 34 * SF, 11 * SF, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = "#ffffff";
    var shoeTw = reduced ? 1 : 0.7 + 0.3 * Math.sin(timeNow * 10);
    drawStarShape(hero.x - 26 * SF, hero.y - 8 * SF, 5.5 * SF * shoeTw, 0.4);
    ctx.fill();
    ctx.fillStyle = wornShoe.color;
    drawStarShape(
      hero.x + 27 * SF,
      hero.y - 6 * SF,
      4.5 * SF * (2 - shoeTw),
      -0.3,
    );
    ctx.fill();
    ctx.restore();
  }
  // 연막 속에서도 캐릭터는 그대로 그린다(앞쪽 연기 자락만 옅게
  // 덮인다). 사라져 보이면 플레이어가 자기 위치를 놓친다.
  drawAura(pose);
  drawWings(pose); // 필살기 때만 펼쳐지는 날개 (평소엔 접혀 있음)
  drawDefenseBack(); // 궁수 회전방패 뒤쪽 슬리퍼
  var img =
    pose && pose.bodyFrame
      ? heroImg(pose.bodyFrame)
      : pose
        ? pose.job === "warrior"
          ? warriorImg(pose.frame)
          : pose.job === "archer"
            ? archerImg(pose.frame)
            : pose.job === "mage"
              ? mageImg(pose.frame)
              : bomberImg(pose.frame)
        : heroImg(heroFrameName());
  if (!img || !img.complete || img.naturalWidth === 0) {
    if (pose) {
      img = heroImg(heroFrameName());
      pose = null;
    }
    if (!img || !img.complete || img.naturalWidth === 0) {
      drawAuraFront();
      return;
    }
  }
  // 공격 포즈가 없을 때만 평소 무기를 그린다(공격 중 중복 표시 없음).
  // 왕슬리퍼·보랏빛 별·폭탄는 캐릭터 앞 레이어(가장 위쪽)에
  // 그려 들고 있는 모습이 보이게 하고, 궁수 빛 활은 얼굴 뒤 레이어에
  // 그려 얼굴을 가리지 않게 한다(평소·공격 모두 같은 순서).
  var carry = pose ? null : carryWeaponPose();
  var w = (h * (pose ? pose.canvasW || 320 : heroDef().canvasW)) / 276;
  // 전사 캔버스는 머리 위 프레임 때문에 292px로 더 높다(키·바닥선 동일)
  var imgH = pose
    ? (h * (pose.imgH || (pose.job === "warrior" ? 292 : 276))) / 276
    : h;
  if (pose && pose.whirl) {
    drawWarriorWhirlTrail(pose);
    if (pose.depth < 0) drawWarriorWhirlSlipper(pose); // 뒤쪽에서는 몸 뒤
  }
  ctx.save();
  if (
    hero.invuln > 0 &&
    hero.hitT <= 0 &&
    !hero.action &&
    !hero.defense &&
    state === "playing"
  ) {
    ctx.globalAlpha = Math.floor(timeNow * 14) % 2 === 0 ? 0.62 : 0.92;
  } else if (state === "playing" && heroInSmoke()) {
    ctx.globalAlpha = 0.86; // 숨어 있는 느낌만 살짝, 위치는 또렷하게
  }
  if (pose && pose.whirl) {
    // 회전 베기: 발밑을 축으로 이동 방향 기울기를 주고, 각도에 따라
    // 몸 너비를 줄였다 펴며 옆→앞→옆→뒤로 도는 느낌을 만든다.
    ctx.translate(hero.x, hero.y - (pose.bob || 0));
    if (pose.tilt) ctx.rotate(pose.tilt);
    ctx.scale(pose.scaleX, 1);
  } else {
    // 기울기 중심은 몸 아래쪽(발밑에서 30px 위)이라 발이 땅에서 크게
    // 떨어지지 않는다. 변환 뒤 원점은 다시 발밑으로 맞춘다.
    ctx.translate(hero.x, hero.y - 30 * SF);
    ctx.scale(pose ? pose.face : hero.face, 1);
    if (pose && pose.tilt) ctx.rotate(pose.tilt);
    ctx.translate(0, 30 * SF);
  }
  // 궁수 빛 활: 캐릭터(얼굴) 뒤 레이어
  if (pose && pose.job === "archer") drawLightBow(pose);
  else if (carry && carry.job === "archer") drawLightBow(carry);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, -w / 2, -imgH, w, imgH);
  ctx.imageSmoothingEnabled = true;
  // 앞 레이어 무기: 전사 왕슬리퍼(회전 베기는 몸 앞/뒤 깊이에 따라
  // 따로 그린다)·마법사 보랏빛 별·폭탄술사 폭탄.
  // 방패돌진·연막 던지기 때는 큰 방어 그림이 무기 대신 앞에 선다.
  // 단 방어 그림이 실제로 떠 있는 동안만 손 무기를 숨긴다: 준비
  // 동작과 방어 종료 뒤 마무리까지 숨기면 신발이 아예 안 보인다.
  var defensePose =
    hero.action && hero.action.kind === "lime" && !!hero.defense;
  if (pose && pose.job === "warrior" && !pose.whirl && !defensePose)
    drawWarriorSlipper(pose);
  else if (pose && pose.job === "mage") drawMageStar(pose);
  else if (pose && pose.job === "bomber" && !defensePose)
    drawBomberSlipper(pose);
  else if (carry && carry.job === "warrior") drawWarriorSlipper(carry);
  else if (carry && carry.job === "mage") drawMageStar(carry);
  else if (carry && carry.job === "bomber") drawBomberSlipper(carry);
  ctx.restore();
  if (pose && pose.whirl && pose.depth >= 0) drawWarriorWhirlSlipper(pose);
  drawDefenseFront();
  drawAuraFront();
}
function deathSeqFrame(m) {
  // 3줄 사망 연출 4프레임을 순서대로: 맞기 -> 끈/털/굽/왕관 -> 어지러움 -> 반짝
  var frac = m.dyingTotal > 0 ? m.dying / m.dyingTotal : 0;
  return frac > 0.75
    ? "death-1"
    : frac > 0.5
      ? "death-2"
      : frac > 0.25
        ? "death-3"
        : "death-4";
}
function monsterFrameName(m) {
  if (m.isBoss) {
    var frames = monDef(m).frames;
    if (m.dying > 0)
      return monDef(m).deathSeq
        ? deathSeqFrame(m)
        : m.dying > 0.55
          ? "death-1"
          : "death-2";
    if (m.bossKind === "kingslipper") {
      if (m.mode === "crouch") return "idle-2";
      if (m.mode === "leap") return "special-1";
      if (m.mode === "land") return m.modeT < 0.38 ? "special-2" : "move-4";
      if (m.mode === "spinPrep" || m.mode === "spin") return "move-3";
    } else if (m.bossKind === "queen") {
      if (m.mode === "throw") {
        return m.modeT < QUEEN_THROW_FIRE_AT
          ? "throw-1"
          : m.modeT < 0.62
            ? "throw-2"
            : "throw-3";
      }
      if (m.mode === "summon")
        return m.modeT < QUEEN_SUMMON_FIRE_AT ? "summon-1" : "summon-2";
    } else if (m.bossKind !== "king") {
      if (m.mode === "pattern")
        return m.modeT < 0.72 ? "special-1" : "special-2";
    } else {
      if (m.mode === "crouch") return "jump-1";
      if (m.mode === "leap") return "jump-2";
      if (m.mode === "land") return "jump-3";
    }
    if (m.hitT > 0) return m.hitT > 0.18 ? "hit-1" : "hit-2";
    if (m.mode === "entrance")
      return frames.idle[Math.floor(timeNow / 0.42) % 2];
    return frames.move[Math.floor(m.hopT) % 4];
  }
  if (m.dying > 0)
    return monDef(m).deathSeq
      ? deathSeqFrame(m)
      : m.dying > 0.45
        ? "death-1"
        : "death-2";
  if (m.hitT > 0) return m.hitT > 0.18 ? "hit-1" : "hit-2";
  if (m.type === "heel" && m.heelPhase === 1) return "special-1";
  if (m.type === "heel" && m.heelPhase === 2) return "special-2";
  if (m.type === "spit" && m.spitT > 0) {
    var spitElapsed = SPIT_ANIM_T - m.spitT;
    return spitElapsed < SPIT_FIRE_AT
      ? "spit-1"
      : spitElapsed < 0.58
        ? "spit-2"
        : "spit-3";
  }
  if (m.type === "boom" && m.fuseT > 0)
    return m.fuseT < 0.45 ? "special-1" : "special-2";
  if (m.type === "zombie" && m.dashT > 0) return "special-2";
  if (m.type === "gold" && m.lifeT > 7.5) return "special-2";
  if (state !== "playing")
    return monDef(m).frames.idle[Math.floor(timeNow / 0.5 + m.hopT) % 2];
  return monDef(m).frames.move[Math.floor(m.hopT) % 4];
}
function drawBossTelegraph() {
  var m = bossRef;
  if (
    m &&
    m.bossKind === "dragon" &&
    m.dying <= 0 &&
    m.mode === "pattern" &&
    !m.patternFired
  ) {
    // 불 뿜기 부채꼴 예고
    ctx.save();
    ctx.fillStyle = "rgba(255,122,26,.20)";
    ctx.beginPath();
    ctx.moveTo(m.x, monCenterY(m));
    ctx.arc(m.x, monCenterY(m), 300 * SF, m.fireAng - 0.46, m.fireAng + 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,122,26,.9)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }
  if (
    m &&
    m.bossKind === "kingslipper" &&
    m.dying <= 0 &&
    m.mode === "spinPrep"
  ) {
    // 회전 돌진 예고: 돌진 방향 복도를 표시한다
    ctx.save();
    ctx.translate(m.x, m.y - 6);
    ctx.rotate(Math.atan2(m.dashDy, m.dashDx));
    ctx.fillStyle = "rgba(255,45,85,.16)";
    ctx.strokeStyle = m.landLocked
      ? "rgba(255,45,85,.98)"
      : "rgba(255,210,62,.95)";
    ctx.lineWidth = m.landLocked ? 4 : 3;
    ctx.setLineDash(m.landLocked ? [] : [10, 7]);
    ctx.beginPath();
    ctx.roundRect(0, -56 * SF, 330 * SF, 112 * SF, 26 * SF);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }
  if (
    !m ||
    (m.bossKind !== "king" && m.bossKind !== "kingslipper") ||
    m.dying > 0 ||
    (m.mode !== "crouch" && m.mode !== "leap")
  )
    return;
  var r = bossLandingRadius();
  var pulse = reduced ? 0 : Math.sin(timeNow * 14) * 0.05;
  ctx.save();
  ctx.fillStyle = "rgba(255,45,85,.16)";
  ctx.beginPath();
  ctx.ellipse(
    m.landX,
    m.landY,
    r * (1 + pulse),
    r * 0.72 * (1 + pulse),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.strokeStyle = m.landLocked
    ? "rgba(255,45,85,.98)"
    : "rgba(255,210,62,.95)";
  ctx.lineWidth = m.landLocked ? 4.5 : 3.5;
  ctx.setLineDash(m.landLocked ? [] : [10, 7]);
  ctx.beginPath();
  ctx.ellipse(m.landX, m.landY, r, r * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(255,210,62,.55)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(m.landX, m.landY, r * 0.45, r * 0.45 * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
function drawMonster(m) {
  var def = monDef(m);
  var capS = bossCapScale(m);
  var w = def.drawW * SF * capS;
  var h = (w * def.canvasH) / def.canvasW;
  var hop =
    m.dying > 0 ||
    m.stun > 0 ||
    (m.isBoss && m.mode !== "chase") ||
    (m.type === "spit" && m.spitT > 0)
      ? 0
      : Math.abs(Math.sin(m.hopT * 1.9)) *
        (m.isBoss ? 8 : m.type === "tank" || m.type === "ugg" ? 6 : 11) *
        SF;
  if (m.isBoss) hop += m.airH || 0;
  var spawnScale =
    m.spawnT < 1 ? 0.3 + 0.7 * (1 - Math.pow(1 - m.spawnT, 3)) : 1;
  var squashY = 1,
    squashX = 1;
  if (m.hitT > 0) {
    var k = Math.sin((m.hitT / 0.42) * Math.PI);
    squashY = 1 - 0.26 * k;
    squashX = 1 + 0.2 * k;
  }
  var shadowScale =
    m.isBoss && m.airH > 0 ? Math.max(0.45, 1 - m.airH / (240 * SF)) : 1;
  var bodyW = w * (def.bodyFrac || (m.type === "spit" ? 0.5 : 0.72));
  drawShadow(m.x, m.y, bodyW * spawnScale * shadowScale);
  if (m.type === "boom" && m.fuseT > 0 && m.dying <= 0) {
    // 폭발 경고 링: 차오를수록 진해진다
    var fr = Math.min(1, m.fuseT / 0.85);
    ctx.save();
    ctx.fillStyle = "rgba(255,45,85," + (0.1 + fr * 0.16).toFixed(3) + ")";
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, 96 * SF, 96 * SF * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = fr > 0.7 ? "rgba(255,45,85,.98)" : "rgba(255,210,62,.95)";
    ctx.lineWidth = 3.5;
    ctx.setLineDash(fr > 0.7 ? [] : [10, 7]);
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, 96 * SF, 96 * SF * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    spawnScale *= 1 + fr * 0.35; // 부풀어 오른다
  }
  if (m.type === "gold" && m.dying <= 0 && !reduced) {
    ctx.save();
    ctx.fillStyle = "#ffd23e";
    for (var gi = 0; gi < 3; gi++) {
      var ga = timeNow * 3.4 + gi * 2.1;
      drawSparkleShape(
        m.x + Math.cos(ga) * 34 * SF,
        monCenterY(m) + Math.sin(ga) * 22 * SF - 8 * SF,
        7 * SF,
        ga,
      );
      ctx.fill();
    }
    ctx.restore();
  }
  var img = monImg(m, monsterFrameName(m));
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.save();
    ctx.translate(m.x, m.y - hop);
    // 왕슬리퍼 회전 돌진: 몸 중심 기준으로 빙글빙글 돈다
    if (
      m.bossKind === "kingslipper" &&
      (m.mode === "spin" || m.mode === "spinPrep") &&
      m.dying <= 0 &&
      !reduced
    ) {
      ctx.translate(0, -def.centerOff * SF * capS);
      ctx.rotate((m.spinRot || 0) * (m.face > 0 ? 1 : -1));
      ctx.translate(0, def.centerOff * SF * capS);
    }
    // most sprites face left (flip when heading right); the spitter's
    // blob is drawn on its right, so it flips the other way
    var flip = def.flipRight ? (m.face > 0 ? -1 : 1) : m.face > 0 ? 1 : -1;
    ctx.scale(flip * spawnScale * squashX, spawnScale * squashY);
    if (m.hitT > 0.3) ctx.filter = "brightness(2.2) saturate(.4)";
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      img,
      (-w * def.anchorX) / def.canvasW,
      (-h * def.baseline) / def.canvasH,
      w,
      h,
    );
    ctx.restore();
    ctx.imageSmoothingEnabled = true;
  }
  if (!m.isBoss && m.dying <= 0 && m.spawnT >= 1) {
    var bw = def.hpBarW * SF,
      bh = 7;
    var bx = m.x - bw / 2,
      by = m.y - hop - (h * def.baseline) / def.canvasH - 8;
    ctx.fillStyle = "rgba(20,16,38,.78)";
    ctx.strokeStyle = "rgba(233,228,255,.5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 4);
    ctx.fill();
    ctx.stroke();
    var frac = Math.max(0, m.hp / m.maxHp);
    if (frac > 0) {
      ctx.fillStyle = frac > 0.35 ? def.hpColor : "#ff4d6d";
      ctx.beginPath();
      ctx.roundRect(bx + 1.5, by + 1.5, (bw - 3) * frac, bh - 3, 3);
      ctx.fill();
    }
  }
}
function drawEnemyProjectile(p) {
  if (p.cannon) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = "#272136";
    ctx.strokeStyle = "#1b1b18";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15 * SF, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.beginPath();
    ctx.arc(-5 * SF, -5 * SF, 4 * SF, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  var img =
    imgCache[
      p.queen ? "assets/boss-queen/blob.webp" : "assets/monster-spit/blob.webp"
    ];
  var ang = Math.atan2(p.vy, p.vx);
  var wob = reduced ? 1 : 1 + Math.sin(p.life * 18) * 0.07;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);
  ctx.scale(wob, 1 / wob);
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, -19 * SF, -13 * SF, 38 * SF, 26 * SF);
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = "#ff6bb5";
    ctx.strokeStyle = "#1b1b18";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17 * SF, 12 * SF, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
function drawProjectile(p) {
  var ang = Math.atan2(p.vy, p.vx);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);
  // tail
  var P = pal();
  var tailGrad = ctx.createLinearGradient(-58, 0, 0, 0);
  if (p.kind === "star") {
    tailGrad.addColorStop(0, P.starRing.replace(/,[\d.]+\)$/, ",0)"));
    tailGrad.addColorStop(1, P.starRing.replace(/,[\d.]+\)$/, ",.8)"));
  } else {
    tailGrad.addColorStop(0, P.lightRing.replace(/,[\d.]+\)$/, ",0)"));
    tailGrad.addColorStop(1, P.lightRing.replace(/,[\d.]+\)$/, ",.9)"));
  }
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.ellipse(-30, 0, 30, p.kind === "star" ? 5.5 : 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (p.kind === "star") {
    ctx.save();
    ctx.shadowColor = P.starRing;
    ctx.shadowBlur = 16;
    ctx.fillStyle = P.star;
    drawStarShape(p.x, p.y, 21, reduced ? 0 : timeNow * 11);
    ctx.fill();
    ctx.fillStyle = P.starPale;
    drawStarShape(p.x, p.y, 10, reduced ? 0 : timeNow * 11);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    ctx.shadowColor = P.lightRing;
    ctx.shadowBlur = 20;
    var orb = ctx.createRadialGradient(p.x - 4, p.y - 4, 2, p.x, p.y, 17);
    orb.addColorStop(0, "#ffffff");
    orb.addColorStop(0.4, P.lightPale);
    orb.addColorStop(0.75, P.light);
    orb.addColorStop(1, P.lightRing.replace(/,[\d.]+\)$/, ",.15)"));
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
function drawSlipper(p) {
  var w = 46 * SF; // 디자인이 읽히는 크기 (판정은 기존 그대로)
  // soft ground shadow so the flight height reads
  ctx.fillStyle = "rgba(8,6,18,.30)";
  ctx.beginPath();
  ctx.ellipse(
    p.x,
    Math.min(H - 8, p.y + 34 * SF),
    w * 0.34,
    w * 0.09,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  // wobbly spin: rotation plus a little jelly squash and bob,
  // 직업 빛 글로우를 입혀 날아간다
  var bob = reduced ? 0 : Math.sin(p.life * 21) * 2.6 * SF;
  var squash = reduced ? 1 : 1 + Math.sin(p.life * 25) * 0.07;
  if (p.phase === "bounce") {
    var bt = Math.min(1, p.phaseT / 0.26);
    squash = 1 + Math.sin(bt * Math.PI) * 0.16; // landing squash
  }
  drawSlipperDesign(
    p.x,
    p.y + bob,
    w,
    p.rot + (reduced ? 0 : Math.sin(p.life * 17) * 0.1),
    p.design,
    jobDef().ring,
    squash,
  );
}
// ----- moonlight glitter powder (silver ponytail ult) -----
// The comet trails and light pillars used to be plain straight lines;
// they are now drawn as scattered, twinkling glitter specks instead.
var GLITTER_COLORS = [
  "#ffffff",
  "#f4efff",
  "#e6dcff",
  "#c9a7ff",
  "#a7f3d0",
  "#ffffff",
  "#8b5cf6",
  "#d1fae5",
];
function glitterHash(n) {
  var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function drawSparkleShape(x, y, r, rot) {
  // slim four-point sparkle, the classic 반짝이 glint
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function drawGlitterSpeck(x, y, r, color, a, sparkle, rot) {
  if (a <= 0.01) return;
  ctx.fillStyle = color;
  ctx.globalAlpha = Math.min(1, a);
  if (sparkle) {
    drawSparkleShape(x, y, r, rot);
  } else {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}
// The powder is baked into a few offscreen sprites once (three
// twinkle phases each, same speck positions) and blitted per comet /
// pillar. Drawing every speck fresh each frame — 42 sky comets plus
// a comet and a pillar per monster, thousands of tiny paths — tanked
// the frame rate during the ult, so the hero and monsters moved in
// visible frame-by-frame steps with a trailing-ghost look.
var glitterTrailSprites = null,
  glitterPillarSprites = null,
  glitterGlowSprite = null;
function sparklePathOn(g, x, y, r, rot) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  g.moveTo(0, -r);
  g.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  g.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  g.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  g.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  g.closePath();
  g.fill();
  g.restore();
}
function makeGlitterSprites() {
  if (glitterTrailSprites) return;
  var v, i, c, g, seed, h1, h2, h3, tw, a, r, color;
  // comet trail: head at the right-centre, powder scattered behind it,
  // dense and bright at the head, spreading and fading to the tail
  glitterTrailSprites = [];
  for (v = 0; v < 3; v++) {
    c = document.createElement("canvas");
    c.width = 340;
    c.height = 140;
    g = c.getContext("2d");
    seed = 7.3;
    for (i = 0; i < 110; i++) {
      h1 = glitterHash(seed + i * 3.17);
      h2 = glitterHash(seed + i * 7.91 + 40);
      h3 = glitterHash(seed + i * 5.43 + 90);
      var f = Math.pow(h1, 1.3); // 0 at the head, 1 at the tail tip
      var gx = 332 - f * 322;
      var gy = 70 + (h2 * 2 - 1) * (3 + f * 46) + f * f * 18;
      tw = 0.35 + 0.65 * Math.abs(Math.sin(v * 2.1 + i * 1.93));
      a = (1 - f * 0.85) * tw;
      r = (1.6 + h3 * 4) * (1 - f * 0.4);
      color = GLITTER_COLORS[i % GLITTER_COLORS.length];
      g.fillStyle = color;
      if (i % 4 === 0) {
        // soft powder puff under the specks, so it reads as a cloud
        g.globalAlpha = a * 0.22;
        g.beginPath();
        g.arc(gx, gy, r * 3.4, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = Math.min(1, a);
      if (i % 4 === 0)
        sparklePathOn(g, gx, gy, r * 3.2, seed + i * 0.9 + v * 0.7);
      else {
        g.beginPath();
        g.arc(gx, gy, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    glitterTrailSprites.push(c);
  }
  // moonlight column: powder scattered through a tall column; drawn
  // scrolling downward with wrap-around so it rains inside the pillar
  glitterPillarSprites = [];
  for (v = 0; v < 3; v++) {
    c = document.createElement("canvas");
    c.width = 180;
    c.height = 340;
    g = c.getContext("2d");
    seed = 3.9;
    for (i = 0; i < 130; i++) {
      h1 = glitterHash(seed + i * 3.71);
      h2 = glitterHash(seed + i * 9.13 + 60);
      h3 = glitterHash(seed + i * 6.37 + 120);
      var fall = h1;
      var px2 = 90 + (h2 * 2 - 1) * 58 * (0.35 + fall * 0.75);
      var py2 = fall * 340;
      tw = 0.3 + 0.7 * Math.abs(Math.sin(v * 2.3 + i * 2.17));
      a = tw * (0.35 + fall * 0.65);
      r = (1.3 + h3 * 3.4) * (0.7 + fall * 0.5);
      color = GLITTER_COLORS[(i + 2) % GLITTER_COLORS.length];
      g.fillStyle = color;
      if (i % 4 === 0) {
        g.globalAlpha = a * 0.15;
        g.beginPath();
        g.arc(px2, py2, r * 3.2, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = Math.min(1, a);
      if (i % 5 === 0) sparklePathOn(g, px2, py2, r * 3, seed + i + v * 0.8);
      else {
        g.beginPath();
        g.arc(px2, py2, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    glitterPillarSprites.push(c);
  }
  // comet head glow, blitted instead of a fresh radial gradient
  c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  g = c.getContext("2d");
  var grad = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  grad.addColorStop(0, "rgba(255,255,255,.85)");
  grad.addColorStop(0.4, "rgba(230,220,255,.4)");
  grad.addColorStop(1, "rgba(201,167,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
  glitterGlowSprite = c;
}
function drawCometGlitterTrail(p, alpha, trailT) {
  makeGlitterSprites();
  var speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
  var len = speed * trailT;
  var hgt = 90 * (p.size / 12);
  var spr =
    glitterTrailSprites[
      reduced ? 0 : Math.abs(Math.floor(timeNow * 9 + p.rot * 3)) % 3
    ];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.vy, p.vx));
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.drawImage(spr, -len, -hgt / 2, len, hgt);
  ctx.restore();
}
function drawGlitterPillar(p, t) {
  // moonlight column on a monster: a faint wash plus glitter powder
  // raining down inside it, instead of a solid beam
  makeGlitterSprites();
  var pw = (p.w || 42) * Math.sin(Math.PI * Math.min(1, t * 1.15));
  var fade = Math.max(0, 1 - t * 0.85);
  var pg = ctx.createLinearGradient(0, p.y - p.size, 0, p.y);
  pg.addColorStop(0, "rgba(201,167,255,0)");
  pg.addColorStop(0.4, "rgba(201,167,255,.14)");
  pg.addColorStop(1, "rgba(230,220,255,.3)");
  ctx.globalAlpha = fade;
  ctx.fillStyle = pg;
  ctx.fillRect(p.x - pw * 0.85, p.y - p.size, pw * 1.7, p.size);
  var seed = p.x * 0.37 + p.y * 0.11;
  var spr =
    glitterPillarSprites[
      reduced ? 0 : Math.abs(Math.floor(timeNow * 8 + p.x * 0.13)) % 3
    ];
  var dw = pw * 2.6,
    dh = p.size;
  var off = reduced ? 0 : ((t * 0.6) % 1) * dh; // powder rains downward
  ctx.save();
  ctx.beginPath();
  ctx.rect(p.x - dw / 2, p.y - dh, dw, dh);
  ctx.clip();
  ctx.globalAlpha = fade;
  ctx.drawImage(spr, p.x - dw / 2, p.y - dh + off - dh, dw, dh);
  ctx.drawImage(spr, p.x - dw / 2, p.y - dh + off, dw, dh);
  ctx.restore();
  // glitter pooling where the moonlight lands
  ctx.globalAlpha = fade * 0.9;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 2, pw * 0.95, pw * 0.3, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (var j = 0; j < (reduced ? 5 : 10); j++) {
    var ja = glitterHash(seed + j * 11.3 + 200) * Math.PI * 2;
    var jr = glitterHash(seed + j * 4.9 + 260);
    drawGlitterSpeck(
      p.x + Math.cos(ja) * pw * 0.95 * jr,
      p.y - 2 + Math.sin(ja) * pw * 0.3 * jr,
      1.4 + jr * 2,
      GLITTER_COLORS[j % GLITTER_COLORS.length],
      fade *
        (reduced ? 0.8 : 0.4 + 0.6 * Math.abs(Math.sin(timeNow * 9 + j * 1.7))),
      j % 3 === 0,
      ja,
    );
  }
}
function drawParticles(groundPass) {
  particles.forEach(function (p) {
    if (p.life < 0) return;
    if (
      (p.type === "crack" || p.type === "bigmoon" || p.type === "footprint") !==
      !!groundPass
    )
      return;
    var t = p.life / p.maxLife;
    var alpha = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    if (p.type === "footprint") {
      // 발자국 효과: 발밑에 모양이 살짝 떠오르며 사라진다
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.95);
      var fs = p.size * (0.8 + t * 0.45);
      if (p.shape === "heart") {
        ctx.fillStyle = p.color;
        drawHeartShape(p.x, p.y, fs, p.rot);
      } else {
        ctx.fillStyle = p.color;
        drawStarShape(p.x, p.y, fs, p.rot);
        ctx.fill();
        ctx.strokeStyle = "rgba(27,27,24,.65)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    } else if (p.type === "shockwave") {
      var ease = 1 - Math.pow(1 - t, 3);
      var sr = 18 + (p.size - 18) * ease;
      ctx.globalAlpha = Math.max(0, 1 - t * 0.75);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 8 * (1 - t) + 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, sr, sr * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.35);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, sr, sr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === "crack") {
      var ca = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
      ctx.globalAlpha = Math.max(0, ca);
      var glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.size);
      glow.addColorStop(0, p.color.replace(/,[\d.]+\)$/, ",.5)"));
      glow.addColorStop(
        0.55,
        (p.glow2 || p.color).replace(/,[\d.]+\)$/, ",.22)"),
      );
      glow.addColorStop(1, p.color.replace(/,[\d.]+\)$/, ",0)"));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineCap = "round";
      p.cracks.forEach(function (c) {
        var mx = p.x + Math.cos(c.a + c.bend) * c.len * 0.55;
        var my = p.y + Math.sin(c.a + c.bend) * c.len * 0.55 * 0.72;
        var ex = p.x + Math.cos(c.a) * c.len;
        var ey = p.y + Math.sin(c.a) * c.len * 0.72;
        ctx.strokeStyle = "rgba(255,210,62,.9)";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mx, my);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,248,214,.95)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mx, my);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      });
    } else if (p.type === "ring") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4 * (1 - t) + 1;
      ctx.beginPath();
      ctx.ellipse(
        p.x,
        p.y,
        p.size + t * 64,
        (p.size + t * 64) * 0.72,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    } else if (p.type === "flash") {
      var fg = ctx.createRadialGradient(
        p.x,
        p.y,
        2,
        p.x,
        p.y,
        p.size * (0.5 + t * 1.6),
      );
      fg.addColorStop(0, "rgba(255,255,255,.95)");
      fg.addColorStop(0.45, p.color);
      fg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + t * 1.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === "impact") {
      // radiating white/yellow impact marks (팡), expanding and fading
      ctx.lineCap = "round";
      for (var ii = 0; ii < 8; ii++) {
        var ia = p.rot + (ii / 8) * Math.PI * 2;
        var long = ii % 2 === 0;
        var inner = p.size * (0.3 + t * 0.55);
        var outer = p.size * ((long ? 0.95 : 0.68) + t * 0.75);
        ctx.strokeStyle = long ? "#ffffff" : p.altColor || "#ffd23e";
        ctx.lineWidth = (long ? 5 : 3.5) * (1 - t * 0.6);
        ctx.beginPath();
        ctx.moveTo(
          p.x + Math.cos(ia) * inner,
          p.y + Math.sin(ia) * inner * 0.88,
        );
        ctx.lineTo(
          p.x + Math.cos(ia) * outer,
          p.y + Math.sin(ia) * outer * 0.88,
        );
        ctx.stroke();
      }
    } else if (p.type === "pillar" && p.glitter) {
      // silver ponytail: moonlight glitter powder, not a solid beam
      drawGlitterPillar(p, t);
    } else if (p.type === "pillar") {
      // light pillar striking a monster (ult / transform)
      var pw = (p.w || 42) * Math.sin(Math.PI * Math.min(1, t * 1.15));
      var pg = ctx.createLinearGradient(0, p.y - p.size, 0, p.y);
      pg.addColorStop(0, p.color.replace(/,[\d.]+\)$/, ",0)"));
      pg.addColorStop(0.35, p.color.replace(/,[\d.]+\)$/, ",.42)"));
      pg.addColorStop(1, p.color.replace(/,[\d.]+\)$/, ",.68)"));
      ctx.globalAlpha = Math.max(0, 1 - t * 0.85);
      ctx.fillStyle = pg;
      ctx.fillRect(p.x - pw / 2, p.y - p.size, pw, p.size);
      ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.fillRect(p.x - pw * 0.16, p.y - p.size, pw * 0.32, p.size);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 2, pw * 0.95, pw * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.type === "bigmoon") {
      // the silver ult's crescent moon: lavender halo, pale moon, tiny stars
      var mIn = Math.min(1, t / 0.16),
        mOut = t > 0.68 ? 1 - (t - 0.68) / 0.32 : 1;
      ctx.globalAlpha = Math.max(0, Math.min(mIn, mOut));
      var mg = ctx.createRadialGradient(
        p.x,
        p.y,
        p.size * 0.2,
        p.x,
        p.y,
        p.size * 2.3,
      );
      mg.addColorStop(0, "rgba(201,167,255,.5)");
      mg.addColorStop(0.55, "rgba(167,139,250,.22)");
      mg.addColorStop(1, "rgba(167,139,250,0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f4efff";
      drawCrescentShape(p.x, p.y, p.size, p.rot);
      ctx.fillStyle = "rgba(230,220,255,.85)";
      drawCrescentShape(
        p.x - p.size * 0.14,
        p.y - p.size * 0.1,
        p.size * 0.82,
        p.rot,
      );
      var moonStars = [
        [0.75, -0.72, 9],
        [1.05, 0.18, 7],
        [0.55, 0.85, 8],
        [-0.95, -0.55, 6.5],
        [1.3, -0.45, 5.5],
      ];
      ctx.fillStyle = "#ffffff";
      moonStars.forEach(function (ms, mi) {
        var tw2 = reduced ? 1 : 0.65 + 0.35 * Math.sin(timeNow * 7 + mi * 1.7);
        drawStarShape(
          p.x + ms[0] * p.size,
          p.y + ms[1] * p.size,
          ms[2] * SF * tw2,
          mi * 0.9,
        );
        ctx.fill();
      });
    } else if (p.type === "arc") {
      // crackling electric arc, flickering as it fades
      var aflick = reduced ? 1 : Math.floor(p.life * 40) % 2 === 0 ? 1 : 0.45;
      ctx.globalAlpha = Math.max(0, (1 - t) * aflick);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      [
        [p.color, (p.w || 2) * 2.6],
        ["#ffffff", p.w || 2],
      ].forEach(function (pass) {
        ctx.strokeStyle = pass[0];
        ctx.lineWidth = pass[1];
        ctx.beginPath();
        p.pts.forEach(function (pt, pi) {
          if (pi === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
      });
    } else if (p.type === "bolt") {
      // jagged lightning bolt (boy ult), flickering as it fades
      var flick = reduced ? 1 : Math.floor(p.life * 36) % 2 === 0 ? 1 : 0.55;
      ctx.globalAlpha = Math.max(0, (1 - t) * flick);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      [
        [p.color, (p.w || 4) * 2.6],
        ["#ffffff", p.w || 4],
      ].forEach(function (pass) {
        ctx.strokeStyle = pass[0];
        ctx.lineWidth = pass[1];
        ctx.beginPath();
        p.pts.forEach(function (pt, pi) {
          if (pi === 0) ctx.moveTo(p.x + pt.x, p.y + pt.y);
          else ctx.lineTo(p.x + pt.x, p.y + pt.y);
        });
        ctx.stroke();
      });
      (p.branches || []).forEach(function (bp) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.4, (p.w || 4) * 0.85);
        ctx.beginPath();
        bp.forEach(function (pt, pi) {
          if (pi === 0) ctx.moveTo(p.x + pt.x, p.y + pt.y);
          else ctx.lineTo(p.x + pt.x, p.y + pt.y);
        });
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.9)";
        ctx.lineWidth = Math.max(0.9, (p.w || 4) * 0.38);
        ctx.beginPath();
        bp.forEach(function (pt, pi) {
          if (pi === 0) ctx.moveTo(p.x + pt.x, p.y + pt.y);
          else ctx.lineTo(p.x + pt.x, p.y + pt.y);
        });
        ctx.stroke();
      });
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(
        p.x,
        p.y - 2,
        30 * SF * (0.5 + t),
        10 * SF * (0.5 + t),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    } else if (p.type === "fallstar" || p.type === "comet") {
      ctx.lineCap = "round";
      var trailT = p.trail || (p.type === "comet" ? 0.16 : 0.1);
      if (p.type === "comet" && p.trail) {
        // no plain line tail: glitter powder scattered and twinkling
        // behind the head (silver / lavender / mint moonlight specks)
        drawCometGlitterTrail(p, alpha, trailT);
      } else {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = Math.max(0, alpha * 0.55);
        ctx.lineWidth = p.type === "comet" ? 4.5 : 3.2;
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * trailT, p.y - p.vy * trailT);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;
      if (p.type === "comet") {
        // glowing head wrapped in a twinkling four-point sparkle
        makeGlitterSprites();
        var gr = p.size * 1.9;
        ctx.drawImage(glitterGlowSprite, p.x - gr, p.y - gr, gr * 2, gr * 2);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.3, 0, Math.PI * 2);
        ctx.fill();
        var htw = reduced
          ? 0.85
          : 0.65 + 0.35 * Math.sin(timeNow * 13 + p.rot * 9);
        drawGlitterSpeck(
          p.x,
          p.y,
          p.size * 1.55 * htw,
          "#ffffff",
          alpha * 0.95,
          true,
          p.rot + (reduced ? 0 : timeNow * 2.2),
        );
      } else {
        drawStarShape(p.x, p.y, p.size * (1 - t * 0.3), p.rot);
        ctx.fill();
      }
    } else if (p.type === "heart") {
      // falling heart, swaying gently as it drops
      var sway = reduced ? 0 : Math.sin((p.life + (p.phase || 0)) * 2.6) * 0.28;
      ctx.fillStyle = p.color;
      drawHeartShape(p.x, p.y, p.size * (1 - t * 0.18), sway);
      ctx.globalAlpha = Math.max(0, alpha * 0.55);
      ctx.fillStyle = "#ffffff";
      drawHeartShape(
        p.x - p.size * 0.3,
        p.y - p.size * 0.34,
        p.size * 0.34,
        sway,
      );
    } else if (p.type === "crescent") {
      ctx.fillStyle = p.color;
      drawCrescentShape(p.x, p.y, p.size, p.rot);
    } else if (p.type === "star" || p.type === "spark") {
      ctx.fillStyle = p.color;
      drawStarShape(p.x, p.y, p.size * (1 - t * 0.55), p.rot);
      ctx.fill();
    } else if (p.type === "shard") {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 0.7);
      ctx.lineTo(p.size * 0.55, p.size * 0.6);
      ctx.lineTo(-p.size * 0.55, p.size * 0.45);
      ctx.closePath();
      ctx.fill();
    } else if (p.type === "jelly") {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = "#1b1b18";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 0.62, p.size * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.beginPath();
      ctx.arc(-p.size * 0.2, -p.size * 0.2, p.size * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === "arrowrain") {
      // 궁수 화살비: 슬리퍼 화살 / 빛 화살이 민트 빛 궤적을 끌며 쏟아진다
      ctx.globalAlpha = Math.max(0, t > 0.92 ? 1 - (t - 0.92) / 0.08 : 1);
      ctx.lineCap = "round";
      var trailGrad = ctx.createLinearGradient(
        p.x - p.vx * 0.17,
        p.y - p.vy * 0.17,
        p.x,
        p.y,
      );
      trailGrad.addColorStop(0, "rgba(46,230,168,0)");
      trailGrad.addColorStop(1, "rgba(46,230,168,.9)");
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = (p.light ? 5 : 6.5) * SF;
      ctx.beginPath();
      ctx.moveTo(p.x - p.vx * 0.17, p.y - p.vy * 0.17);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.95)";
      ctx.lineWidth = 1.8 * SF;
      ctx.beginPath();
      ctx.moveTo(p.x - p.vx * 0.12, p.y - p.vy * 0.12);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      if (p.light) {
        // 빛 화살: 민트 샤프트 + 흰 화살촉 + 분홍 깃
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.shadowColor = "rgba(46,230,168,.98)";
        ctx.shadowBlur = 14 * SF;
        ctx.strokeStyle = "#5eead4";
        ctx.lineWidth = 4 * SF;
        ctx.beginPath();
        ctx.moveTo(-34 * SF, 0);
        ctx.lineTo(10 * SF, 0);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#1b1b18";
        ctx.lineWidth = 1.8 * SF;
        ctx.beginPath();
        ctx.moveTo(24 * SF, 0);
        ctx.lineTo(8 * SF, -7 * SF);
        ctx.lineTo(11 * SF, 0);
        ctx.lineTo(8 * SF, 7 * SF);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff6bb5";
        ctx.beginPath();
        ctx.moveTo(-34 * SF, 0);
        ctx.lineTo(-44 * SF, -9 * SF);
        ctx.lineTo(-38 * SF, 0);
        ctx.lineTo(-44 * SF, 9 * SF);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        drawSlipperDesign(
          p.x,
          p.y,
          54 * SF,
          p.rot + 0.5,
          p.design,
          "rgba(46,230,168,.98)",
        );
      }
    } else if (p.type === "bombdrop") {
      // 큰 폭탄 낙하: 그림자·착탄 링이 좁아지며 폭발 직전까지.
      // 얼굴이 있는 그림이라 회전 대신 살짝 흔들리며 떨어진다.
      ctx.globalAlpha = 1;
      var bt2 = Math.min(1, t);
      var dropY = p.y - (1 - bt2 * bt2) * 310 * SF;
      ctx.fillStyle = "rgba(8,6,18,.38)";
      ctx.beginPath();
      ctx.ellipse(
        p.x,
        p.y + 10 * SF,
        p.size * (0.16 + bt2 * 0.3),
        p.size * (0.05 + bt2 * 0.09),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.strokeStyle = "rgba(255,122,26,.92)";
      ctx.lineWidth = 3 * SF;
      ctx.beginPath();
      ctx.ellipse(
        p.x,
        p.y + 10 * SF,
        p.size * (0.62 - bt2 * 0.24),
        p.size * (0.2 - bt2 * 0.07),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      drawBombOnSlipper(
        p.x,
        dropY,
        p.size * 0.95,
        reduced ? 0 : Math.sin(p.life * 9 + p.rot) * 0.16,
        p.vr < 0,
        "rgba(255,122,26,.98)",
        p.design,
      );
    } else if (p.type === "giantslipper") {
      // 전사 필살기: 거대한 금빛 왕슬리퍼가 화면 위에서 내려찍힌다
      var gw = p.size,
        gh = (gw * 236) / 432;
      var fallT = Math.min(1, p.life / 0.38);
      var squash = 1;
      var gy2;
      if (fallT < 1) {
        gy2 = -gh * 0.35 + (p.y + gh * 0.35) * fallT * fallT;
        ctx.globalAlpha = Math.min(1, fallT * 3);
      } else {
        var holdT = Math.min(1, (p.life - 0.38) / 0.3);
        squash = 1 + Math.sin(holdT * Math.PI) * 0.16; // 착지 찌그러짐
        gy2 = p.y - Math.max(0, p.life - 0.72) * 90 * SF; // 살짝 떠오르며 사라짐
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, (p.life - 0.74) / 0.31));
      }
      // 착탄 그림자
      ctx.save();
      ctx.globalAlpha *= 0.55;
      ctx.fillStyle = "rgba(8,6,18,.5)";
      ctx.beginPath();
      ctx.ellipse(
        p.x,
        p.y + gh * 0.34,
        gw * (0.2 + fallT * 0.3),
        gh * (0.07 + fallT * 0.11),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
      // 금빛 후광
      var gGlow = ctx.createRadialGradient(
        p.x,
        gy2,
        gw * 0.08,
        p.x,
        gy2,
        gw * 0.78,
      );
      gGlow.addColorStop(0, "rgba(255,210,62,.5)");
      gGlow.addColorStop(0.55, "rgba(255,210,62,.2)");
      gGlow.addColorStop(1, "rgba(255,210,62,0)");
      ctx.fillStyle = gGlow;
      ctx.beginPath();
      ctx.arc(p.x, gy2, gw * 0.78, 0, Math.PI * 2);
      ctx.fill();
      // 떨어지는 빛 궤적
      if (fallT < 1 && !reduced) {
        ctx.strokeStyle = "rgba(255,240,170,.75)";
        ctx.lineWidth = 5 * SF;
        ctx.lineCap = "round";
        [-0.32, -0.12, 0.1, 0.3].forEach(function (off) {
          ctx.beginPath();
          ctx.moveTo(p.x + gw * off, gy2 - gh * 0.4 - 120 * SF);
          ctx.lineTo(p.x + gw * off, gy2 - gh * 0.32);
          ctx.stroke();
        });
      }
      drawSlipperDesign(
        p.x,
        gy2,
        gw,
        p.rot,
        p.design,
        "rgba(255,210,62,.98)",
        squash,
        p.face > 0,
      );
      // 뒤꿈치 위 큰 왕관
      ctx.save();
      ctx.translate(p.x, gy2);
      ctx.rotate(p.rot);
      ctx.scale(p.face > 0 ? -1 : 1, 1);
      ctx.fillStyle = "#ffd23e";
      ctx.strokeStyle = "#1b1b18";
      ctx.lineWidth = 3 * SF;
      var kw2 = gw * 0.1,
        kx2 = -gw * 0.37,
        ky2 = -gh * 0.34;
      ctx.beginPath();
      ctx.moveTo(kx2 - kw2, ky2 + kw2 * 0.55);
      ctx.lineTo(kx2 - kw2 * 0.85, ky2 - kw2 * 0.5);
      ctx.lineTo(kx2 - kw2 * 0.3, ky2 + kw2 * 0.05);
      ctx.lineTo(kx2, ky2 - kw2 * 0.8);
      ctx.lineTo(kx2 + kw2 * 0.3, ky2 + kw2 * 0.05);
      ctx.lineTo(kx2 + kw2 * 0.85, ky2 - kw2 * 0.5);
      ctx.lineTo(kx2 + kw2, ky2 + kw2 * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff4d6d";
      ctx.beginPath();
      ctx.arc(kx2, ky2 + kw2 * 0.28, kw2 * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      drawStarShape(gw * 0.46, -gh * 0.24, 11 * SF, reduced ? 0 : timeNow * 6);
      ctx.fill();
      ctx.restore();
    } else if (p.type === "telegraph") {
      // 마법사 별비가 떨어질 자리 표시 (링이 좁아지며 착탄 임박)
      ctx.globalAlpha = Math.max(0, (0.35 + t * 0.55) * (p.soft ? 0.6 : 1));
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(
        p.x,
        p.y,
        p.size * (1.15 - t * 0.15),
        p.size * 0.72 * (1.15 - t * 0.15),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, (0.16 + t * 0.2) * (p.soft ? 0.45 : 1));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === "starfall") {
      // 별비가 빙글빙글 떨어진다 (기존 형태 그대로, 보랏빛만 맞춤)
      var fy = p.y - (1 - t * t) * 250 * SF;
      ctx.strokeStyle = "rgba(167,139,250,.7)";
      ctx.lineWidth = 4 * SF;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x + 26 * SF, fy - 64 * SF);
      ctx.lineTo(p.x, fy);
      ctx.stroke();
      ctx.save();
      ctx.translate(p.x, fy);
      ctx.rotate(p.rot + (reduced ? 0 : p.life * p.vr));
      ctx.shadowColor = "rgba(167,139,250,.95)";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "#a78bfa";
      drawStarShape(0, 0, p.size, 0);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffd23e";
      ctx.strokeStyle = "#1b1b18";
      ctx.lineWidth = 2 * SF;
      drawStarShape(0, 0, p.size * 0.58, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (p.type === "defenseshoe") {
      // 마법사 순간이동 신발 잔상: 장착 신발 그림이 빛 색으로 사라진다
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.92);
      drawSlipperDesign(
        p.x,
        p.y,
        p.size * (1 + t * 0.22),
        p.rot,
        p.design,
        p.color,
        1,
        p.face > 0,
      );
      ctx.fillStyle = "#ffffff";
      drawStarShape(
        p.x + p.face * p.size * 0.34,
        p.y - p.size * 0.28,
        7 * SF * (1 - t * 0.4),
        reduced ? 0 : timeNow * 8,
      );
      ctx.fill();
    } else if (p.type === "smoke") {
      // 연막 연기 한 덩이: 부드럽게 커지며 흩어진다
      var sIn = Math.min(1, t / 0.18);
      ctx.globalAlpha = Math.max(0, sIn * (1 - t) * 0.5);
      var sr2 = p.size * (0.55 + t * 0.85);
      var sg = ctx.createRadialGradient(
        p.x,
        p.y - sr2 * 0.25,
        sr2 * 0.15,
        p.x,
        p.y,
        sr2,
      );
      sg.addColorStop(0, "rgba(" + p.color + ",.9)");
      sg.addColorStop(0.72, "rgba(" + p.color + ",.55)");
      sg.addColorStop(1, "rgba(" + p.color + ",0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, sr2, sr2 * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // dot
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}
function drawPickups() {
  pickups.forEach(function (pk) {
    var bob = reduced ? 0 : Math.sin(timeNow * 5 + pk.x * 0.05) * 3;
    var x = pk.x,
      y = pk.y + bob;
    ctx.save();
    ctx.translate(x, y);
    if (pk.kind === "exp") {
      var r = (pk.value >= 24 ? 11 : pk.value >= 16 ? 9.5 : 8) * SF;
      ctx.fillStyle = "#b9e62e";
      ctx.strokeStyle = "#1b1b18";
      ctx.lineWidth = 2;
      drawStarShape(0, 0, r, timeNow * 2.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (pk.kind === "coin") {
      var cr = (pk.value >= 10 ? 14 : 10.5) * SF;
      ctx.fillStyle = "#ffd23e";
      ctx.strokeStyle = "#1b1b18";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#e8a90c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, cr * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      if (pk.value >= 10) {
        ctx.fillStyle = "#1b1b18";
        ctx.font =
          "900 " +
          Math.round(13 * SF) +
          "px 'Pretendard Variable', Pretendard, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(pk.value), 0, 1);
      }
    } else if (pk.kind === "heart") {
      ctx.fillStyle = "#ff4d6d";
      ctx.strokeStyle = "#1b1b18";
      ctx.lineWidth = 2.2;
      drawHeartShape(0, 0, 15 * SF, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.beginPath();
      ctx.arc(-5 * SF, -5 * SF, 3.4 * SF, 0, Math.PI * 2);
      ctx.fill();
    } else if (pk.kind === "bomb") {
      ctx.fillStyle = "#272136";
      ctx.strokeStyle = "#1b1b18";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 2 * SF, 13 * SF, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#ffd23e";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(2 * SF, -10 * SF);
      ctx.quadraticCurveTo(9 * SF, -17 * SF, 13 * SF, -14 * SF);
      ctx.stroke();
      ctx.fillStyle = "#ffd23e";
      drawStarShape(14 * SF, -14 * SF, 6 * SF, timeNow * 6);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.8)";
      ctx.beginPath();
      ctx.arc(-4.5 * SF, -2 * SF, 3.6 * SF, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

function drawFloaters() {
  floaters.forEach(function (f) {
    var t = f.life / f.maxLife;
    var rise = t * 54;
    var scale =
      t < 0.22
        ? 0.5 + (t / 0.22) * 0.65
        : t < 0.4
          ? 1.15 - ((t - 0.22) / 0.18) * 0.15
          : 1;
    var alpha = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(f.x, f.y - rise);
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font =
      "900 " + f.size + "px 'Pretendard Variable', Pretendard, sans-serif";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#1b1b18";
    ctx.strokeText(f.text, 0, 0);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, 0, 0);
    if (f.sub) {
      ctx.font = "900 14px 'Pretendard Variable', Pretendard, sans-serif";
      var tw = ctx.measureText(f.sub).width + 22;
      ctx.fillStyle = "rgba(20,16,38,.88)";
      ctx.strokeStyle = "#1b1b18";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, f.size * 0.55, tw, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#b9e62e";
      ctx.fillText(f.sub, 0, f.size * 0.55 + 13);
    }
    ctx.restore();
  });
}
function draw() {
  // start every frame from a clean state so nothing (alpha, filter,
  // blend mode) can leak in and leave ghost trails behind movement
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.save();
  if (shake > 0 && !reduced) {
    ctx.translate(rand(-shake, shake), rand(-shake, shake) * 0.7);
  }
  drawBackground();
  drawParticles(true); // ground crack/glow under the characters
  drawBossTelegraph();
  drawDefenseGround();
  var entities = monsters.map(function (m) {
    return {
      y: m.y,
      draw: function () {
        drawMonster(m);
      },
    };
  });
  if (state !== "ready") entities.push({ y: hero.y, draw: drawHero });
  entities.sort(function (a, b) {
    return a.y - b.y;
  });
  entities.forEach(function (e) {
    e.draw();
  });
  drawPickups();
  enemyProjectiles.forEach(drawEnemyProjectile);
  projectiles.forEach(drawProjectile);
  slippers.forEach(drawSlipper);
  basicProjectiles.forEach(drawBasicProjectile);
  drawParticles(false);
  if (screenFlash > 0) {
    ctx.fillStyle = "rgba(255,248,214," + (screenFlash * 0.5).toFixed(3) + ")";
    ctx.fillRect(-24, -24, W + 48, H + 48);
  }
  if (ultTint > 0) {
    ctx.fillStyle = "rgba(" + ultTintRgb + "," + ultTint.toFixed(3) + ")";
    ctx.fillRect(-24, -24, W + 48, H + 48);
  }
  drawFloaters();
  ctx.restore();
}

// ---------- main loop ----------
var lastTs = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  if (!lastTs) lastTs = ts;
  var rawDt = Math.min(0.033, (ts - lastTs) / 1000);
  lastTs = ts;
  if (rawDt > 0) {
    var dt = rawDt * timeScale;
    // 히트스톱: 처치 순간 아주 짧게 시간이 느려진다
    if (hitStop > 0 && state === "playing") {
      hitStop -= rawDt;
      dt *= 0.08;
    }
    // 시간 가속(테스트 훅) 때도 물리가 튀지 않게 잘게 나눠 돌린다
    var guard = 0;
    while (dt > 0 && guard < 40) {
      var step = Math.min(0.033, dt);
      update(step);
      dt -= step;
      guard += 1;
      if (state === "levelup") break; // 선택 중에는 더 진행하지 않는다
    }
  }
  draw();
}

// ---------- Supabase 연동 ----------
// 아직 키를 넣지 않은 상태라 지금은 기기 기록(localStorage)만 쓴다.
// 연결하면 게스트도 랭킹 등록이 된다: 닉네임을 등록하는 순간 익명
// 계정(anonymous sign-in)이 자동으로 만들어져 그 계정으로 랭킹 행이
// 올라가고, 나중에 카카오·구글로 로그인하면 익명 계정에 그대로
// 연결(linkIdentity)돼서 닉네임·기록이 이어진다.
// 연결하려면 아래 두 가지만 하면 된다.
// 1) SUPABASE_CONFIG에 프로젝트 URL과 anon(publishable) 키를 넣기.
//    anon 키는 공개돼도 되는 키다. service_role 키는 절대 넣지 마라.
// 2) Supabase 대시보드 SQL Editor에서 아래 SQL을 한 번 실행하고,
//    Authentication > Providers에서 Kakao·Google·Anonymous sign-ins를
//    켜고, Authentication > Settings에서 Manual linking을 켜고,
//    URL Configuration에 이 게임 주소(redirect URL)를 등록하기.
//
//   create table public.player_saves (
//     user_id uuid primary key references auth.users(id) on delete cascade,
//     nickname text not null default '',
//     coins integer not null default 0,
//     growth jsonb,        -- 레벨·경험치·능력치(카드 강화)
//     progress jsonb,      -- 던전 해금·클리어
//     ranking jsonb,       -- 랭킹 최고 기록 + 닉네임
//     records jsonb,       -- 최고기록(레벨·처치·생존·클리어)
//     updated_at timestamptz not null default now()
//   );
//   create table public.ranking_entries (
//     user_id uuid primary key references auth.users(id) on delete cascade,
//     nickname text not null,
//     nickname_norm text generated always as
//       (lower(regexp_replace(nickname, '\s+', '', 'g'))) stored,
//     score integer not null default 0,
//     best jsonb,
//     updated_at timestamptz not null default now(),
//     constraint ranking_nickname_len
//       check (char_length(nickname) between 2 and 12),
//     constraint ranking_nickname_no_jamo
//       check (nickname !~ '[ㄱ-ㅎㅏ-ㅣ]'),
//     constraint ranking_nickname_not_digits
//       check (nickname !~ '^[0-9 _-]+$'),
//     constraint ranking_nickname_clean
//       check (nickname_norm !~
//         '(시발|씨발|병신|지랄|좆|존나|개새끼|새끼|씹|미친놈|미친년|또라이|등신|걸레|창녀|섹스|자지|보지|야동|포르노|운영자|관리자|admin|official|fuck|shit|bitch)')
//   );
//   -- 닉네임 중복 금지 (대소문자·공백 차이만 있는 이름도 중복)
//   create unique index ranking_nickname_norm_key
//     on public.ranking_entries (nickname_norm);
//   alter table public.player_saves enable row level security;
//   alter table public.ranking_entries enable row level security;
//   create policy "own save read" on public.player_saves
//     for select using (auth.uid() = user_id);
//   create policy "own save insert" on public.player_saves
//     for insert with check (auth.uid() = user_id);
//   create policy "own save update" on public.player_saves
//     for update using (auth.uid() = user_id)
//     with check (auth.uid() = user_id);
//   create policy "ranking read all" on public.ranking_entries
//     for select using (true);
//   create policy "own ranking insert" on public.ranking_entries
//     for insert with check (auth.uid() = user_id);
//   create policy "own ranking update" on public.ranking_entries
//     for update using (auth.uid() = user_id)
//     with check (auth.uid() = user_id);
//
//   이미 예전 SQL로 ranking_entries를 만들었다면 이것만 추가 실행
//   (중복 닉네임이 이미 있으면 unique index 생성이 실패하니 먼저 정리):
//   alter table public.ranking_entries
//     add column if not exists nickname_norm text generated always as
//       (lower(regexp_replace(nickname, '\s+', '', 'g'))) stored;
//   create unique index if not exists ranking_nickname_norm_key
//     on public.ranking_entries (nickname_norm);
//
// 키가 없으면 라이브러리도 불러오지 않는다. 로그인하면 서버 기록과
// 기기 기록을 합쳐서(코인·레벨·기록은 큰 쪽, 던전 해금은 합집합)
// 양쪽에 다시 저장하므로, 게스트로 놀던 기록이 사라지지 않는다.
// SUPABASE_CONFIG는 루트의 config.js에서 로드됨
var CloudSync = (function () {
  var client = null,
    user = null,
    libPromise = null,
    pushTimer = null;
  function configured() {
    return !!(SUPABASE_CONFIG.url && SUPABASE_CONFIG.anonKey);
  }
  function loadLib() {
    if (window.supabase) return Promise.resolve(window.supabase);
    if (!libPromise) {
      libPromise = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        // 버전 고정: 떠다니는 @2를 쓰면 바뀐 외부 코드가 로그인
        // 세션에 접근할 수 있어 정확한 버전으로 못 박는다
        s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0";
        s.onload = function () {
          resolve(window.supabase);
        };
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    return libPromise;
  }
  function ensureClient() {
    if (client) return Promise.resolve(client);
    return loadLib().then(function (lib) {
      client = lib.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
      return client;
    });
  }
  // 지금 기기 기록을 서버 행 모양으로 모은다
  function collect() {
    var ranking = Ranking.load();
    ranking.nickname = validNicknameOf(ranking);
    return {
      nickname: ranking.nickname,
      coins: loadTotalCoins(),
      growth: growthState,
      progress: progressState,
      ranking: ranking,
      records: Records.load(),
    };
  }
  // 서버 기록을 기기 기록과 합쳐서 적용한다 (어느 쪽도 잃지 않게)
  function applyRemote(row) {
    if (!row) return;
    var local = collect();
    try {
      saveTotalCoins(Math.max(local.coins, Math.floor(Number(row.coins) || 0)));
      var rg = row.growth,
        lg = local.growth;
      if (
        rg &&
        (Number(rg.level) > Number(lg.level) ||
          (Number(rg.level) === Number(lg.level) &&
            Number(rg.exp) > Number(lg.exp)))
      ) {
        window.localStorage.setItem(GROWTH_STORAGE_KEY, JSON.stringify(rg));
        growthState = loadGrowth();
      }
      var rp = row.progress;
      if (rp && Array.isArray(rp.unlocked)) {
        rp.unlocked.forEach(function (id) {
          if (DUNGEONS[id] && progressState.unlocked.indexOf(id) < 0) {
            progressState.unlocked.push(id);
          }
        });
        if (rp.cleared && typeof rp.cleared === "object") {
          DUNGEON_ORDER.forEach(function (id) {
            if (rp.cleared[id]) progressState.cleared[id] = true;
          });
        }
        saveProgress(progressState);
        progressState = loadProgress();
      }
      var rr = row.records,
        lr = local.records;
      if (rr) {
        var merged = { version: 1, updatedAt: new Date().toISOString() };
        ["bestLevel", "bestKills", "bestTimeSec", "clears"].forEach(
          function (k) {
            merged[k] = Math.max(
              Math.floor(Number(lr[k]) || 0),
              Math.floor(Number(rr[k]) || 0),
            );
          },
        );
        window.localStorage.setItem(Records.KEY, JSON.stringify(merged));
      }
      var rk = row.ranking,
        lk = local.ranking;
      // 서버 닉네임도 규칙 검사를 통과한 것만 받아온다
      var remoteNick = "";
      [rk && rk.nickname, row.nickname].forEach(function (n) {
        var c = NicknameRules.check(n);
        if (!remoteNick && c.ok) remoteNick = c.name;
      });
      if (rk) {
        var best = lk.best;
        if (rk.best && (!best || Number(rk.best.score) > Number(best.score))) {
          best = rk.best;
        }
        window.localStorage.setItem(
          Ranking.KEY,
          JSON.stringify({
            version: 1,
            nickname: remoteNick || lk.nickname || "",
            best: best,
            updatedAt: new Date().toISOString(),
          }),
        );
      } else if (remoteNick && !lk.nickname) {
        Ranking.setNickname(remoteNick);
      }
    } catch (err) {
      /* 합치기 실패해도 기기 기록은 그대로 둔다 */
    }
    if (typeof refreshTotalCoins === "function") refreshTotalCoins();
    renderStartRecords();
  }
  // 세션만 확인한다. 없다고 계정을 만들지는 않는다.
  function currentSessionUser() {
    if (user) return Promise.resolve(user);
    return ensureClient().then(function (c) {
      return c.auth.getSession().then(
        function (res) {
          var session = res && res.data ? res.data.session : null;
          if (session && session.user) user = session.user;
          return user;
        },
        function () {
          return null;
        },
      );
    });
  }
  // 게스트 랭킹 등록용 익명 계정: 닉네임을 등록할 때만 만든다.
  // 이미 세션(게스트든 로그인이든)이 있으면 그대로 쓴다.
  function ensureGuestSession() {
    return currentSessionUser().then(function (u) {
      if (u) return u;
      return client.auth.signInAnonymously().then(function (res) {
        if (res && res.error) throw res.error;
        user = res && res.data ? res.data.user : null;
        return user;
      });
    });
  }
  function rankingRow(data) {
    var best = data.ranking.best;
    return {
      user_id: user.id,
      nickname: data.nickname,
      score: best ? best.score : 0,
      best: best || null,
      updated_at: new Date().toISOString(),
    };
  }
  function isDuplicateError(err) {
    return (
      !!err &&
      (err.code === "23505" ||
        /duplicate|unique/i.test(String(err.message || "")))
    );
  }
  function push() {
    if (!configured()) return Promise.resolve(false);
    // 로그인했거나 닉네임이 등록된 게스트만 서버에 올린다
    if (!user && !validNicknameOf(Ranking.load()))
      return Promise.resolve(false);
    return ensureGuestSession()
      .then(function () {
        if (!user) return false;
        var data = collect();
        var saveRow = Object.assign(
          { user_id: user.id, updated_at: new Date().toISOString() },
          data,
        );
        var jobs = [client.from("player_saves").upsert(saveRow)];
        // 기록이 아직 없어도 닉네임 행을 올려 이름을 내 것으로 잡아둔다
        // (score 0인 행은 랭킹 목록에 뜨지 않는다)
        if (data.nickname)
          jobs.push(client.from("ranking_entries").upsert(rankingRow(data)));
        return Promise.all(jobs).then(function (results) {
          if (
            results.some(function (r) {
              return r && isDuplicateError(r.error);
            })
          )
            document.dispatchEvent(new CustomEvent("ranking-duplicate"));
          return !results.some(function (r) {
            return r && r.error;
          });
        });
      })
      .then(
        function (ok) {
          return ok;
        },
        function () {
          return false;
        },
      );
  }
  // 저장이 잦은 게임이라 1.5초 조용해진 뒤 한 번만 올린다
  function schedule() {
    if (!configured()) return;
    if (!user && !validNicknameOf(Ranking.load())) return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      pushTimer = null;
      push();
    }, 1500);
  }
  // 닉네임 등록: 게스트면 익명 계정을 만들어 중복 확인 후 올린다.
  // 결과: { ok:true, local?:true } | { ok:false, code:"duplicate"|"error" }
  function registerNickname(name) {
    var checked = NicknameRules.check(name);
    if (!checked.ok)
      return Promise.resolve({ ok: false, code: "invalid", msg: checked.msg });
    if (!configured()) return Promise.resolve({ ok: true, local: true });
    return ensureGuestSession()
      .then(function () {
        if (!user) return { ok: false, code: "error" };
        return client
          .from("ranking_entries")
          .select("user_id")
          .eq("nickname_norm", checked.norm)
          .maybeSingle()
          .then(function (res) {
            if (res && res.error) return { ok: false, code: "error" };
            if (res && res.data && res.data.user_id !== user.id)
              return { ok: false, code: "duplicate" };
            var data = collect();
            data.nickname = checked.name;
            return client
              .from("ranking_entries")
              .upsert(rankingRow(data))
              .then(function (r) {
                if (r && r.error)
                  return {
                    ok: false,
                    code: isDuplicateError(r.error) ? "duplicate" : "error",
                  };
                return { ok: true };
              });
          });
      })
      .then(
        function (r) {
          return r;
        },
        function () {
          return { ok: false, code: "error" };
        },
      );
  }
  // 서버 랭킹 목록 (점수 있는 행만 상위 100명). 실패하면 null.
  function fetchRanking() {
    if (!configured()) return Promise.resolve(null);
    return currentSessionUser()
      .then(function () {
        return client
          .from("ranking_entries")
          .select("user_id,nickname,score,best")
          .gt("score", 0)
          .order("score", { ascending: false })
          .limit(100)
          .then(function (res) {
            if (!res || res.error || !Array.isArray(res.data)) return null;
            return res.data.map(function (row) {
              var b = row.best || {};
              return {
                nickname: row.nickname,
                score: Math.floor(Number(row.score) || 0),
                level: Math.floor(Number(b.level) || 0),
                kills: Math.floor(Number(b.kills) || 0),
                timeSec: Math.floor(Number(b.timeSec) || 0),
                bossKills: Math.floor(Number(b.bossKills) || 0),
                dungeon: typeof b.dungeon === "string" ? b.dungeon : "",
                job: typeof b.job === "string" ? b.job : "",
                character: b.character || "",
                legacy: b.legacy === true,
                isMe: !!user && row.user_id === user.id,
              };
            });
          });
      })
      .then(
        function (r) {
          return r;
        },
        function () {
          return null;
        },
      );
  }
  // 상위 100명 밖일 때 내 정확한 순위
  function fetchMyRank(score) {
    if (!configured()) return Promise.resolve(null);
    return ensureClient()
      .then(function (c) {
        return c
          .from("ranking_entries")
          .select("user_id", { count: "exact", head: true })
          .gt("score", score)
          .then(function (res) {
            return res && !res.error && typeof res.count === "number"
              ? res.count + 1
              : null;
          });
      })
      .then(
        function (r) {
          return r;
        },
        function () {
          return null;
        },
      );
  }
  function pullAndMerge() {
    if (!client || !user) return;
    client
      .from("player_saves")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(
        function (res) {
          if (res && !res.error) applyRemote(res.data);
          push(); // 합친 결과를 서버에도 반영
        },
        function () {
          /* 오프라인이면 기기 기록으로 계속 */
        },
      );
  }
  function init() {
    if (!configured()) return; // 키 없음 = 기기 기록만
    ensureClient().then(
      function (c) {
        c.auth.getSession().then(function (res) {
          user =
            res && res.data && res.data.session ? res.data.session.user : null;
          if (user) pullAndMerge();
        });
        c.auth.onAuthStateChange(function (_event, session) {
          var next = session ? session.user : null;
          if (next && (!user || next.id !== user.id)) {
            user = next;
            pullAndMerge();
          } else {
            user = next;
          }
        });
      },
      function () {
        /* 라이브러리 실패 = 기기 기록으로 계속 */
      },
    );
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") push();
    });
  }
  // "unconfigured" | "redirecting" | "error"
  function signIn(provider) {
    if (!configured()) return Promise.resolve("unconfigured");
    return currentSessionUser()
      .then(function () {
        var redirectTo = window.location.origin + window.location.pathname;
        function oauth() {
          return client.auth
            .signInWithOAuth({
              provider: provider, // "kakao" | "google"
              options: { redirectTo: redirectTo },
            })
            .then(function (res) {
              return res && res.error ? "error" : "redirecting";
            });
        }
        // 게스트로 등록한 닉네임·기록을 그대로 이어받기 위해 익명
        // 계정에 카카오·구글을 연결한다. 연결이 안 되면(수동 연결 꺼짐,
        // 이미 있는 계정 등) 일반 로그인으로 넘어가고 기록은 합쳐진다.
        if (user && user.is_anonymous && client.auth.linkIdentity) {
          return client.auth
            .linkIdentity({
              provider: provider,
              options: { redirectTo: redirectTo },
            })
            .then(function (res) {
              return res && res.error ? oauth() : "redirecting";
            }, oauth);
        }
        return oauth();
      })
      .then(
        function (r) {
          return r;
        },
        function () {
          return "error";
        },
      );
  }
  return {
    configured: configured,
    init: init,
    signIn: signIn,
    schedule: schedule,
    push: push,
    registerNickname: registerNickname,
    fetchRanking: fetchRanking,
    fetchOnlineCount: function () {
      return ensureClient().then(function (c) {
        var since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        return c.from("ranking_entries")
          .select("user_id", { count: "exact", head: true })
          .gte("updated_at", since)
          .then(function (res) { return (res && !res.error) ? res.count : null; });
      }, function () { return null; });
    },
    fetchMyRank: fetchMyRank,
    isLoggedIn: function () {
      return !!user && !user.is_anonymous;
    },
    getProvider: function () {
      if (!user || user.is_anonymous) return null;
      var id = user.identities;
      if (id && id.length > 0) return id[0].provider;
      var m = user.app_metadata;
      return (m && m.provider) || null;
    },
    getEmail: function () {
      return (user && user.email) || "";
    },
    getNickname: function () {
      return Ranking.load().nickname || "";
    },
    signOut: function () {
      if (!client) return Promise.resolve();
      return client.auth.signOut().then(function () { user = null; });
    },
    isGuest: function () {
      return !!user && !!user.is_anonymous;
    },
  };
})();
CloudSync.init();

// ---------- flow ----------
function refreshTotalCoins() {
  var total = loadTotalCoins();
  var el = document.getElementById("totalCoins");
  if (el) el.textContent = String(total);
  var shopEl = document.getElementById("shopCoins");
  if (shopEl) shopEl.textContent = String(total);
  return total;
}
function startGame() {
  if (!isDungeonUnlocked(currentDungeon)) {
    applyDungeon(highestUnlockedDungeon(), true);
    openDungeonSelect();
    return;
  }
  saveGrowthFromRun();
  // 일시정지에서 다시 시작하면 버려지는 판의 기록·코인을 먼저 확정한다
  if (state === "playing" || state === "paused" || state === "levelup") {
    commitRunRecords();
  }
  bankRunCoins();
  musicUnlocked = true;
  ensureAudio(); // the start tap is the gesture that unlocks audio
  // 보스는 판마다 젤리왕/젤리 여왕 번갈아 (첫 판은 젤리왕)
  var runIndex = 0;
  try {
    runIndex = parseInt(window.localStorage.getItem(RUN_STORAGE_KEY), 10) || 0;
    window.localStorage.setItem(RUN_STORAGE_KEY, String(runIndex + 1));
  } catch (err) {
    /* storage unavailable: king every time */
  }
  nextBossKind = runIndex % 2 === 0 ? "king" : "queen";
  recordsBefore = Records.load(); // 신기록 판정 기준
  recordsCommitted = false;
  lastRecordResult = null;
  resetGame();
  state = "playing";
  playSfx("start");
  startBgm();
  startOverlay.classList.add("hidden");
  jobOverlay.classList.add("hidden");
  dexOverlay.classList.add("hidden");
  if (typeof shopOverlay !== "undefined" && shopOverlay)
    shopOverlay.classList.add("hidden");
  if (typeof myOverlay !== "undefined" && myOverlay)
    myOverlay.classList.add("hidden");
  if (typeof rankOverlay !== "undefined" && rankOverlay)
    rankOverlay.classList.add("hidden");
  dungeonOverlay.classList.add("hidden");
  overOverlay.classList.add("hidden");
  levelOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  pauseBtn.classList.remove("hidden");
  // 대표 젤리를 첫 스폰에 섞어 고른 던전이 시작하자마자 보이게 한다
  if (dungeonDef().signature) spawnMonster(dungeonDef().signature);
  else spawnMonster();
  spawnMonster();
  addFloater(
    dungeonDef().name,
    W / 2,
    H * 0.24,
    40,
    "#c4a6ff",
    "WAVE 1 · " + jobDef().name + " — 3분 안에 보스 처치!",
  );
  // 지난 판에서 레벨업 선택을 못 고르고 나왔으면 여기서 이어서 고른다
  if (pendingChoices > 0) openLevelChoice();
}
// 판 종료: 체력 소진("hp"), 시간 초과("time"), 클리어("clear"), 귀환("return").
// clear: 보스 처치 후 즉시 결과 화면. 무한 도전은 결과 화면 버튼으로 선택.
function endRun(reason) {
  if (runEnded) return;
  runEnded = true;
  endReason = reason || "hp";
  state = "ending";
  if (endReason === "clear") {
    // 클리어: dying 애니메이션 충분히 보이도록 1.8초
    endingT = 1.8;
    if (!clearCounted) {
      clearCounted = true;
      Records.addClear();
    }
    unlockNextDungeon(currentDungeon);
    saveGrowthFromRun();
  } else {
    endingT = 0.85;
  }
  pauseBtn.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  levelOverlay.classList.add("hidden");
  stopBgm();
  hero.action = null;
  kickReaction = null;
  if (hero.whirl) hero.face = hero.whirl.face;
  hero.whirl = null;
  hero.whirlLean = 0;
  if (endReason === "clear") {
    // 클리어 효과음은 이미 combat.js에서 stageClear로 재생됨
  } else {
    playSfx("gameOver", 0.3);
  }
  if (endReason === "time") {
    showBanner("시간 초과!", "보스를 시간 안에 못 잡았어", false);
  }
  updateHud(true);
}
