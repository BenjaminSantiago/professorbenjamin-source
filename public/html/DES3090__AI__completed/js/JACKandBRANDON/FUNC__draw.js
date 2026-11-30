function draw__CHIPS()
{
    return;
}

function get__scaledGAMEVIEW()
{
    const scale_factor = Math.min(canvas.width / GAME__w, canvas.height / GAME__h);

    return {
        scale_factor,
        offset_x: (canvas.width  - (GAME__w * scale_factor)) / 2,
        offset_y: (canvas.height - (GAME__h * scale_factor)) / 2,
    };
}

function lerp(start, end, t)
{
    return start + ((end - start) * t);
}

function ease__outCUBIC(t)
{
    return 1 - Math.pow(1 - t, 3);
}

function stage__TO__screen(view, x, y)
{
    return {
        x: view.offset_x + (x * view.scale_factor),
        y: view.offset_y + (y * view.scale_factor),
    };
}

function draw__DECK_AT(x, y, w, h)
{
    c.save();
    c.shadowColor = "rgba(0, 0, 0, 0.58)";
    c.shadowBlur = 16;
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 9;
    c.drawImage(
        card_back,
        x,
        y,
        w,
        h
    );
    c.restore();
}

function draw__DECK()
{
    draw__DECK_AT(
        DECK__origin__x - (DECK__display__w / 2),
        DECK__origin__y,
        DECK__display__w,
        DECK__display__h
    );
}

function draw__HANDSPRITE(img, x, y, w, h, rotation)
{
    c.save();
    c.translate(x + (w / 2), y + h);
    c.rotate(rotation);
    c.drawImage(img, -(w / 2), -h, w, h);
    c.restore();
}

function draw__HANDSPRITE_FLIPPED(img, x, y, w, h, rotation)
{
    c.save();
    c.translate(x + (w / 2), y + h);
    c.scale(-1, 1);
    c.rotate(-rotation);
    c.drawImage(img, -(w / 2), -h, w, h);
    c.restore();
}

function draw__ACTIVEDEALCARD(view, active_card)
{
    if(!active_card){ return; }

    const draw_img = active_card.SHOWING ? active_card.img : card_back;
    const card_x = view.offset_x + (active_card.x * view.scale_factor);
    const card_y = view.offset_y + (active_card.y * view.scale_factor);
    const card_w = active_card.w * view.scale_factor;
    const card_h = active_card.h * view.scale_factor;

    c.save();
    c.translate(card_x, card_y + (card_h / 2));
    c.rotate(active_card.angle);
    c.drawImage(draw_img, -(card_w / 2), -(card_h / 2), card_w, card_h);
    c.restore();
}

function draw__GAMECURSOR(x, y)
{
    c.drawImage(cursor, x, y, CURSOR__w, CURSOR__h);
}

function draw__HANDAMOUNTS()
{
    c.save();
    c.fillStyle = "#ffffff";
    c.textBaseline = "middle";
    c.shadowColor = "rgba(0, 0, 0, 0.92)";
    c.shadowBlur = 6;
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 4;
    c.font = "bold 96px Arial";

    if(p1__hand.length > 0)
    {
        c.textAlign = "center";
        c.fillText(`${p1__hand__value}`, cardLOC__p1__x[0] - 175, cardLOC__p1__y[0] + 114);
    }

    if(p2__hand.length > 0)
    {
        c.textAlign = "center";
        c.fillText(`${p2__hand__value}`, cardLOC__p2__x[2] + 186, cardLOC__p2__y[0] + 114);
    }

    c.restore();
}

function draw__CARDOUTLINES()
{
    if(!card_outline.complete){ return; }

    c.drawImage(card_outline, 245, 96, 600, 600);
    c.drawImage(card_outline, 1005, 96, 600, 600);
}

function draw__PLAYERNUMS()
{
    if(!player_nums.complete){ return; }
    if(!draw__PLAYERNUMS.processed)
    {
        const offscreen = document.createElement("canvas");
        const offscreen_ctx = offscreen.getContext("2d");
        offscreen.width = player_nums.width;
        offscreen.height = player_nums.height;
        offscreen_ctx.clearRect(0, 0, offscreen.width, offscreen.height);
        offscreen_ctx.drawImage(player_nums, 0, 0);

        const img_data = offscreen_ctx.getImageData(0, 0, offscreen.width, offscreen.height);
        const pixels = img_data.data;
        for(let i = 0; i < pixels.length; i += 4)
        {
            const r = pixels[i];
            const g = pixels[i + 1];
            const b = pixels[i + 2];
            if(g > 110 && g > r + 20 && g > b + 20)
            {
                pixels[i + 3] = 0;
            }
        }
        offscreen_ctx.putImageData(img_data, 0, 0);
        draw__PLAYERNUMS.processed = offscreen;
    }

    c.drawImage(draw__PLAYERNUMS.processed, 208, 12, 1500, 108);
}

function draw__PLACEYOURBETS()
{
    if(!place_your_bets.complete){ return; }

    const draw_w = 920;
    const draw_h = draw_w * (place_your_bets.height / place_your_bets.width);
    c.drawImage(
        place_your_bets,
        (GAME__w / 2) - (draw_w / 2),
        390,
        draw_w,
        draw_h
    );
}

function draw__RULESOVERLAY()
{
    const title = "PERIL! RULES";
    const sections = [
        {
            heading: "Goal",
            lines: [
                "2 players. Get to 17, or finish closer to 17 than your opponent without going past it.",
                "Both players bet first, then each gets 2 face-down cards that flip face up."
            ]
        },
        {
            heading: "Card Values",
            lines: [
                "Ace = +1",
                "Number cards = shown value",
                "Face cards = -1"
            ]
        },
        {
            heading: "Turns",
            lines: [
                "Players alternate who starts each round and each new game.",
                "On your turn, choose Hit or Stand.",
                "Your first 3 cards stay on the top row."
            ]
        },
        {
            heading: "Double Down",
            lines: [
                "You can only double down after you have already hit once.",
                "A 4th card goes on the lower row.",
                "You add an amount equal to your initial bet, or go all-in if you cannot cover the full double."
            ]
        },
        {
            heading: "Winning",
            lines: [
                "If one player hits 17, the other still gets a chance to play and possibly push.",
                "If both players are tied after both doubled down, the round goes to sudden death.",
                "In sudden death, closest to 17 wins even if a player goes over 17.",
                "If sudden death is still tied, it is a push and no chips change hands."
            ]
        }
    ];

    c.save();
    c.fillStyle = "rgba(5, 9, 8, 0.78)";
    c.fillRect(0, 0, canvas.width, canvas.height);

    const panel_w = Math.min(canvas.width * 0.82, 1120);
    const panel_h = Math.min(canvas.height * 0.82, 760);
    const panel_x = (canvas.width - panel_w) / 2;
    const panel_y = (canvas.height - panel_h) / 2;

    c.fillStyle = "rgba(20, 120, 40, 0.95)";
    c.strokeStyle = "#f0e2cf";
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(panel_x, panel_y, panel_w, panel_h, 28);
    c.fill();
    c.stroke();

    c.fillStyle = "#ff4a5f";
    c.textAlign = "center";
    c.textBaseline = "top";
    c.font = "bold 52px Arial";
    c.shadowColor = "rgba(0, 0, 0, 0.5)";
    c.shadowBlur = 0;
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 6;
    c.fillText(title, canvas.width / 2, panel_y + 28);

    const column_gap = 34;
    const column_w = (panel_w - 90 - column_gap) / 2;
    const left_x = panel_x + 40;
    const right_x = left_x + column_w + column_gap;
    const top_y = panel_y + 120;
    const block_gap = 18;

    function draw__RULEBLOCK(section, x, y)
    {
        let cursor_y = y;
        c.textAlign = "left";
        c.shadowOffsetY = 4;
        c.fillStyle = "#fff6e8";
        c.font = "bold 28px Arial";
        c.fillText(section.heading, x, cursor_y);
        cursor_y += 36;

        c.font = "22px Arial";
        c.shadowOffsetY = 0;
        for(const line of section.lines)
        {
            const wrapped = wrap__RULETEXT(line, column_w, c);
            for(const wrapped_line of wrapped)
            {
                c.fillText(wrapped_line, x, cursor_y);
                cursor_y += 28;
            }
            cursor_y += 6;
        }

        return cursor_y + block_gap;
    }

    let left_y = top_y;
    let right_y = top_y;
    left_y = draw__RULEBLOCK(sections[0], left_x, left_y);
    left_y = draw__RULEBLOCK(sections[1], left_x, left_y);
    left_y = draw__RULEBLOCK(sections[2], left_x, left_y);
    right_y = draw__RULEBLOCK(sections[3], right_x, right_y);
    right_y = draw__RULEBLOCK(sections[4], right_x, right_y);

    c.textAlign = "center";
    c.fillStyle = "#fff6e8";
    c.font = "bold 24px Arial";
    c.fillText("Press Y to close   |   Press U for game select", canvas.width / 2, panel_y + panel_h - 42);
    c.restore();
}

function wrap__RULETEXT(text, max_width, ctx)
{
    const words = text.split(" ");
    const lines = [];
    let current_line = "";

    for(const word of words)
    {
        const candidate = current_line ? `${current_line} ${word}` : word;
        if(ctx.measureText(candidate).width <= max_width)
        {
            current_line = candidate;
        }else
        {
            if(current_line){ lines.push(current_line); }
            current_line = word;
        }
    }

    if(current_line){ lines.push(current_line); }
    return lines;
}

function draw__METERBAR(x, y, slot_x, slot_y, slot_w, slot_h, filled_steps, total_steps, tint_color = null)
{
    const fill_ratio = Math.max(0, Math.min(filled_steps / total_steps, 1));
    const bar_h = Math.round(slot_h * fill_ratio);
    const bar_y = y + slot_y + (slot_h - bar_h);

    if(bar_h <= 0){ return; }

    c.save();
    c.beginPath();
    c.rect(x + slot_x, y + slot_y, slot_w, slot_h);
    c.clip();

    c.fillStyle = tint_color || "#f84f63";
    c.beginPath();
    c.roundRect(x + slot_x, bar_y, slot_w, bar_h, Math.min(slot_w * 0.18, 10));
    c.fill();

    c.restore();
}

function draw__BETTINGMETER(x, y, current_bet, current_stack)
{
    const meter_w = Math.round(320 * 0.7);
    const meter_h = Math.round(415 * 0.7);
    const meter_scale = meter_w / 318;
    const meter_max = Math.max(game__targetCHIPS, CREDIT__step);
    const total_steps = Math.max(Math.round((meter_max - CREDIT__min) / CREDIT__step), 1);
    const stack_steps = Math.max(0, Math.min(Math.round((current_stack - CREDIT__min) / CREDIT__step), total_steps));
    const bet_steps = Math.max(0, Math.min(current_bet / CREDIT__step, stack_steps));

    const meter_src_x = 140;
    const meter_src_y = 94;
    const meter_src_w = 318;
    const meter_src_h = 412;

    // Inner vertical track in the meter frame.
    const slot_x = (6 * meter_scale) + 6;
    const slot_y = (4 * meter_scale) + 4;
    const slot_w = (82 * meter_scale) + 8;
    const slot_h = 308 * meter_scale;

    c.save();
    draw__METERBAR(x, y, slot_x, slot_y, slot_w, slot_h, stack_steps, total_steps, null);
    draw__METERBAR(x, y, slot_x, slot_y, slot_w, slot_h, bet_steps, total_steps, "rgba(150, 180, 255, 0.92)");

    c.drawImage(betting__meter, meter_src_x, meter_src_y, meter_src_w, meter_src_h, x, y, meter_w, meter_h);

    c.save();
    c.textAlign = "center";
    c.textBaseline = "top";
    c.fillStyle = "#ffffff";
    c.shadowColor = "rgba(0, 0, 0, 0.82)";
    c.shadowBlur = 3;
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 2;
    c.font = "bold 12px Arial";
    c.fillText("BETTING | TOTAL CHIPS", x + (meter_w / 2), y + meter_h - 60);
    c.font = "bold 24px Arial";
    c.fillText(`${current_bet} | ${current_stack}`, x + (meter_w / 2), y + meter_h - 38);
    c.restore();

    c.restore();
}

function draw__BETTINGMETERS()
{
    draw__BETTINGMETER(48, canvas.height - 338, player_1__bet, player_1__stack);
    draw__BETTINGMETER(canvas.width - 272, canvas.height - 338, player_2__bet, player_2__stack);
}

function draw__MENUCURSOR(x, y)
{
    c.drawImage(cursor, x, y, CURSOR__w * 0.82, CURSOR__h * 0.82);
}

function draw__ACTIONMENU(player_number)
{
    const menu_x = 118;
    const menu_y = 256;

    c.drawImage(hitandstand, menu_x, menu_y, 2550 * 0.16, 3300 * 0.16);

    if(can__PLAYERDOUBLEDOWN(player_number) && !deal__singleCARD)
    {
        if(dd__int__curr < dd__int__max)
        {
            dd__int__curr++;
        }else
        {
            dd__int__curr = 0;
            dd__white = !dd__white;
        }

        c.drawImage(
            dd__white ? doubleDOWN__white : doubleDOWN__red,
            132,
            458,
            2550 * 0.16,
            3300 * 0.16
        );
    }
}

function draw__RESTINGHAND(img, x, y, w, h, phase_offset, rotation_scale)
{
    const t = performance.now() / 1000;
    const orbit_x = Math.cos(t * 1.15 + phase_offset) * 10;
    const orbit_y = Math.sin(t * 1.15 + phase_offset) * 7;
    const rotation = Math.sin(t * 1.8 + phase_offset) * rotation_scale;

    draw__HANDSPRITE(img, x + orbit_x, y + orbit_y, w, h, rotation);
}

function draw__INITIALDEALHANDS(view)
{
    const deck_screen = stage__TO__screen(view, DECK__origin__x, DECK__origin__y);
    const deck_w = DECK__display__w * view.scale_factor;
    const deck_h = DECK__display__h * view.scale_factor;
    const hand_w = 600;
    const hand_h = 600;
    const progress = Math.min(deal__cardTIMER / DEAL__cardDURATION, 1);
    const move_to_deck = ease__outCUBIC(Math.min(progress / DEAL__grabEND, 1));
    const throw_progress = Math.max(0, (progress - DEAL__pinchEND) / (1 - DEAL__pinchEND));
    const eased_throw = ease__outCUBIC(throw_progress);

    const left_rest_x = deck_screen.x - 380;
    const left_rest_y = deck_screen.y + 160;
    const grab_x = deck_screen.x - 250;
    const grab_y = deck_screen.y - 95;
    const throw_x = deck_screen.x - 340;
    const throw_y = deck_screen.y - 130;
    const left_x = progress < DEAL__pinchEND
    ? lerp(left_rest_x, grab_x, move_to_deck)
    : lerp(grab_x, throw_x, eased_throw);
    const left_y = progress < DEAL__pinchEND
    ? lerp(left_rest_y, grab_y, move_to_deck)
    : lerp(grab_y, throw_y, eased_throw);
    const left_rotation = progress < DEAL__pinchEND
    ? lerp(-0.04, -0.16, move_to_deck)
    : lerp(-0.16, 0.26, eased_throw);

    const right_x = deck_screen.x - 45;
    const right_y = deck_screen.y - 10;
    const active_deal_order = [p1__hand[0], p1__hand[1], p2__hand[0], p2__hand[1]];
    const active_card = active_deal_order[deal__sequenceINDEX];

    draw__HANDSPRITE(HAND__R__hold, right_x, right_y, hand_w, hand_h, 0.02);
    draw__DECK_AT(deck_screen.x - (deck_w / 2), deck_screen.y, deck_w, deck_h);
    draw__ACTIVEDEALCARD(view, active_card);
    draw__HANDSPRITE(progress < DEAL__pinchEND ? HAND__L__grab : HAND__L__throw, left_x, left_y, hand_w, hand_h, left_rotation);
}

function draw__SINGLEDEALHANDS(view)
{
    if(!deal__singleCARD){ return; }

    const deck_screen = stage__TO__screen(view, DECK__origin__x, DECK__origin__y);
    const deck_w = DECK__display__w * view.scale_factor;
    const deck_h = DECK__display__h * view.scale_factor;
    const hand_w = 600;
    const hand_h = 600;
    const progress = Math.min(deal__singleTIMER / DEAL__cardDURATION, 1);
    const move_to_deck = ease__outCUBIC(Math.min(progress / DEAL__grabEND, 1));
    const throw_progress = Math.max(0, (progress - DEAL__pinchEND) / (1 - DEAL__pinchEND));
    const eased_throw = ease__outCUBIC(throw_progress);

    const left_rest_x = deck_screen.x - 380;
    const left_rest_y = deck_screen.y + 160;
    const grab_x = deck_screen.x - 250;
    const grab_y = deck_screen.y - 95;
    const throw_x = deck_screen.x - 340;
    const throw_y = deck_screen.y - 130;
    const left_x = progress < DEAL__pinchEND
    ? lerp(left_rest_x, grab_x, move_to_deck)
    : lerp(grab_x, throw_x, eased_throw);
    const left_y = progress < DEAL__pinchEND
    ? lerp(left_rest_y, grab_y, move_to_deck)
    : lerp(grab_y, throw_y, eased_throw);
    const left_rotation = progress < DEAL__pinchEND
    ? lerp(-0.04, -0.16, move_to_deck)
    : lerp(-0.16, 0.26, eased_throw);

    const right_x = deck_screen.x - 45;
    const right_y = deck_screen.y - 10;

    draw__HANDSPRITE(HAND__R__hold, right_x, right_y, hand_w, hand_h, 0.02);
    draw__DECK_AT(deck_screen.x - (deck_w / 2), deck_screen.y, deck_w, deck_h);
    draw__ACTIVEDEALCARD(view, deal__singleCARD.card);
    draw__HANDSPRITE(progress < DEAL__pinchEND ? HAND__L__grab : HAND__L__throw, left_x, left_y, hand_w, hand_h, left_rotation);
}

function draw__CLEANUPHANDS(view)
{
    const deck_screen = stage__TO__screen(view, DECK__origin__x, DECK__origin__y);
    const hand_w = 600;
    const hand_h = 600;
    const sweep_progress = Math.min(round__cleanupTIMER / 30, 1);
    const eased_sweep = ease__outCUBIC(sweep_progress);

    const left_start_x = 90;
    const left_start_y = canvas.height - hand_h + 180;
    const right_start_x = canvas.width - hand_w - 90;
    const right_start_y = canvas.height - hand_h + 180;

    const left_target_x = deck_screen.x - 420;
    const left_target_y = deck_screen.y + 110;
    const right_target_x = deck_screen.x - 180;
    const right_target_y = deck_screen.y + 70;

    draw__HANDSPRITE(
        HAND__L__throw,
        lerp(left_start_x, left_target_x, eased_sweep),
        lerp(left_start_y, left_target_y, eased_sweep),
        hand_w,
        hand_h,
        lerp(-0.05, 0.18, eased_sweep)
    );

    draw__HANDSPRITE(
        HAND__R__hold,
        lerp(right_start_x, right_target_x, eased_sweep),
        lerp(right_start_y, right_target_y, eased_sweep),
        hand_w,
        hand_h,
        lerp(0.03, -0.08, eased_sweep)
    );
}

function draw__DEVILHANDS(view)
{
    if(gameSTATE == STATE.initial_HANDS && deal__sequenceINDEX < 4)
    {
        draw__INITIALDEALHANDS(view);
        return;
    }

    if(deal__singleCARD)
    {
        draw__SINGLEDEALHANDS(view);
        return;
    }

    if(round__cleanupACTIVE)
    {
        draw__CLEANUPHANDS(view);
        return;
    }

    const hand_w = 600;
    const hand_h = 600;
    const hand_offset_y = 180;
    const left_rest_x = 90;
    const left_rest_y = canvas.height - hand_h + hand_offset_y;
    const right_rest_x = canvas.width - hand_w - 90;
    const right_rest_y = canvas.height - hand_h + hand_offset_y;

    if(gameSTATE == STATE.checkWINNER && is__WINSPEECH(speech__displayKEY))
    {
        const gesture_progress = ease__outCUBIC(Math.min((speech__timer + 1) / 24, 1));

        if(speech__displayKEY == "player1wins")
        {
            draw__HANDSPRITE(
                HAND__L__throw,
                lerp(left_rest_x, 210, gesture_progress),
                lerp(left_rest_y, canvas.height - hand_h + 120, gesture_progress),
                hand_w,
                hand_h,
                lerp(-0.08, -0.34, gesture_progress)
            );
            draw__RESTINGHAND(HAND__R__rest, right_rest_x, right_rest_y, hand_w, hand_h, Math.PI, 0.05);
            return;
        }

        if(speech__displayKEY == "player2wins")
        {
            draw__RESTINGHAND(HAND__L__rest, left_rest_x, left_rest_y, hand_w, hand_h, 0, -0.05);
            draw__HANDSPRITE_FLIPPED(
                HAND__L__throw,
                lerp(right_rest_x, canvas.width - hand_w - 210, gesture_progress),
                lerp(right_rest_y, canvas.height - hand_h + 120, gesture_progress),
                hand_w,
                hand_h,
                lerp(0.08, 0.34, gesture_progress)
            );
            return;
        }
    }

    if(gameSTATE == STATE.checkWINNER && speech__displayKEY == "push")
    {
        const cross_progress = ease__outCUBIC(Math.min((speech__timer + 1) / 24, 1));

        draw__HANDSPRITE(
            HAND__L__throw,
            lerp(left_rest_x, canvas.width / 2 - 370, cross_progress),
            lerp(left_rest_y, canvas.height - hand_h + 110, cross_progress),
            hand_w,
            hand_h,
            lerp(-0.08, -0.2, cross_progress)
        );

        draw__HANDSPRITE_FLIPPED(
            HAND__L__throw,
            lerp(right_rest_x, canvas.width / 2 - 230, cross_progress),
            lerp(right_rest_y, canvas.height - hand_h + 110, cross_progress),
            hand_w,
            hand_h,
            lerp(0.08, 0.2, cross_progress)
        );
        return;
    }

    draw__RESTINGHAND(HAND__L__rest, left_rest_x, left_rest_y, hand_w, hand_h, 0, -0.05);
    draw__RESTINGHAND(HAND__R__rest, right_rest_x, right_rest_y, hand_w, hand_h, Math.PI, 0.05);
}

function get__speechBUBBLE_KEY()
{
    if(match__finalACTIVE)
    {
        if(match__winner == 1){ return "player1wins"; }
        if(match__winner == 2){ return "player2wins"; }
        return null;
    }

    if(gameSTATE == STATE.suddenDEATH)
    {
        return "suddendeath";
    }

    if(gameSTATE == STATE.checkWINNER)
    {
        if(sudden__active)
        {
            const sudden_winner = get__WINNINGPLAYER();
            if(sudden_winner == 1){ return "player1wins"; }
            if(sudden_winner == 2){ return "player2wins"; }
            return "push";
        }

        const p1_bust = p1__hand__value > 17;
        const p2_bust = p2__hand__value > 17;

        if(p1_bust && !p2_bust)
        {
            return "player1busts";
        }

        if(p2_bust && !p1_bust)
        {
            return "player2busts";
        }

        if(p1__hand__value == p2__hand__value)
        {
            if(player_1__doubled && player_2__doubled)
            {
                return "suddendeath";
            }
            return "push";
        }

        if(p1__hand__value > p2__hand__value)
        {
            return "player1wins";
        }

        if(p2__hand__value > p1__hand__value)
        {
            return "player2wins";
        }
    }

    return null;
}

function get__WINNINGPLAYER()
{
    if(sudden__active)
    {
        const p1_distance = Math.abs(17 - p1__hand__value);
        const p2_distance = Math.abs(17 - p2__hand__value);
        if(p1_distance < p2_distance){ return 1; }
        if(p2_distance < p1_distance){ return 2; }
        return 0;
    }

    const p1_bust = p1__hand__value > 17;
    const p2_bust = p2__hand__value > 17;

    if(p1_bust && !p2_bust){ return 2; }
    if(p2_bust && !p1_bust){ return 1; }
    if(p1_bust && p2_bust){ return 0; }

    if(p1__hand__value > p2__hand__value){ return 1; }
    if(p2__hand__value > p1__hand__value){ return 2; }

    return 0;
}

function get__speechBUBBLE_IMAGE(speech_key)
{
    if(speech_key == "suddendeath"){ return speech__suddendeath; }
    if(speech_key == "player1busts"){ return speech__p1busts; }
    if(speech_key == "player2busts"){ return speech__p2busts; }
    if(speech_key == "push"){ return speech__push; }
    if(speech_key == "player1wins"){ return speech__player1wins; }
    if(speech_key == "player2wins"){ return speech__player2wins; }

    return null;
}

function get__QUEUEDSPEECHKEY(speech_key)
{
    if(speech_key == "player1busts"){ return "player2wins"; }
    if(speech_key == "player2busts"){ return "player1wins"; }

    return null;
}

function is__WINSPEECH(speech_key)
{
    return speech_key == "player1wins" || speech_key == "player2wins";
}

function draw__speechBUBBLE()
{
    const speech_key = get__speechBUBBLE_KEY();
    if(speech_key != speech__currentKEY)
    {
        speech__currentKEY = speech_key;
        speech__displayKEY = speech_key;
        speech__queuedKEY = get__QUEUEDSPEECHKEY(speech_key);
        speech__timer = 0;
        speech__alpha = 0;
        speech__rise = 0;
    }

    if(!speech__displayKEY){ return; }

    if(speech__queuedKEY && speech__timer > 85)
    {
        speech__displayKEY = speech__queuedKEY;
        speech__queuedKEY = null;
        speech__timer = 0;
        speech__alpha = 0;
        speech__rise = 0;
    }

    if(is__WINSPEECH(speech__displayKEY) && speech__timer == 0)
    {
        play_AUDIO('devil_laughs');
    }

    const speech_bubble = get__speechBUBBLE_IMAGE(speech__displayKEY);
    if(!speech_bubble){ return; }

    speech__alpha = Math.min(speech__alpha + 0.04, 1);

    const rise_progress = Math.min((speech__rise + 0.08), 1);
    speech__rise = rise_progress;
    const eased_rise = 1 - Math.pow(1 - rise_progress, 3);

    const max_w = 620;
    const max_h = 250;
    const bubble_scale = Math.min(max_w / speech_bubble.width, max_h / speech_bubble.height);
    const bubble_w = speech_bubble.width * bubble_scale;
    const bubble_h = speech_bubble.height * bubble_scale;
    const bubble_x = (canvas.width / 2) - (bubble_w / 2);
    const bubble_y = canvas.height - bubble_h - 25 - (eased_rise * 55);

    c.save();
    c.globalAlpha = speech__alpha;
    c.drawImage(speech_bubble, bubble_x, bubble_y, bubble_w, bubble_h);
    c.restore();

    speech__timer++;
}

// main draw 
//------------------------------------------------------------------------------>
function draw()
{
    //CLEAR/REFRESH THE SCREEN
    c.fillStyle = "#FFFFFF";
    c.fillRect(0, 0, canvas.width, canvas.height);

    if(gameMODE == MODE.title)
    {
        //apple drink, it's greeeeeeeeen.
        c.fillStyle = "#18882d";
        c.fillRect(0, 0, canvas.width, canvas.height);

        const view = get__scaledGAMEVIEW();

        //draw title
        c.drawImage(
            title_screen_bg,
            view.offset_x,
            view.offset_y,
            GAME__w * view.scale_factor,
            GAME__h * view.scale_factor
        );
        
        //draw cursor
        c.drawImage(
            cursor,
            view.offset_x + (cursorLOC__title[title__cOPTION][title__cITEM][0] * view.scale_factor) - (70 * view.scale_factor),
            view.offset_y + (cursorLOC__title[title__cOPTION][title__cITEM][1] * view.scale_factor),
            85 * view.scale_factor,
            99 * view.scale_factor
        );
    }
    else if(gameMODE == MODE.game)
    {
        const view = get__scaledGAMEVIEW();

        // Fill the whole browser with the moving texture first.
        c.drawImage(bg__texture, diag__x, diag__y, canvas.width, canvas.height);
        c.drawImage(bg__texture, diag__x + canvas.width, diag__y, canvas.width, canvas.height);
        c.drawImage(bg__texture, diag__x, diag__y + canvas.height, canvas.width, canvas.height);
        c.drawImage(bg__texture, diag__x + canvas.width, diag__y + canvas.height, canvas.width, canvas.height);

        // Stretch the table art to the full viewport height so no extra border shows.
        c.drawImage(bg, 0, 0, canvas.width, canvas.height);

        c.save();
        c.translate(view.offset_x, view.offset_y);
        c.scale(view.scale_factor, view.scale_factor);

        if(gameSTATE != STATE.p1__betting && gameSTATE != STATE.p2__betting && !match__finalACTIVE)
        {
            draw__CARDOUTLINES();
        }
        draw__PLAYERNUMS();

        if(gameSTATE != STATE.initial_HANDS && !deal__singleCARD)
        {
            draw__DECK();
        }

        if(diag__x >= -canvas.width)
        {
            diag__x--;
        }else 
        {
            diag__x = 0;
        }

        if(diag__y >= -canvas.height)
        {
            diag__y--;
        }else
        {
            diag__y = 0;
        }


        if(gameSTATE == STATE.p1__betting)
        {
            //player indicator
            draw__GAMECURSOR(cursorLOC__p01__x, cursorLOC__p01__y);
            draw__PLACEYOURBETS();
            draw__CHIPS();  
        }else if(gameSTATE == STATE.p2__betting)
        {
            update__CPUBETTING();

            //player indicator
            draw__GAMECURSOR(cursorLOC__p02__x, cursorLOC__p02__y);
            draw__PLACEYOURBETS();
            draw__CHIPS();
        }else if(gameSTATE == STATE.initial_HANDS)
        {
            // console.log("got here");
            //initial hands
            if(p1__hand.length == 0)
            {
                p1__hand.push(deck[0]);
                p1__hand.push(deck[1]);
                deck.splice(0,2);
            }

            if(p2__hand.length == 0)
            {
                p2__hand.push(deck[0]);
                p2__hand.push(deck[1]);
                deck.splice(0,2);
            }

            draw__CHIPS();
            if(draw__INITIALHANDS_SEQUENCE())
            {
                reset__PLAYCURSOR();
                gameSTATE = get__NEXTPLAYSTATE();
            }

        }else if(gameSTATE == STATE.p1__playing)
        {
            update__SINGLEDEAL();
            draw__GAMECURSOR(cursorLOC__p01__x, cursorLOC__p01__y);               
            draw__MENUCURSOR(cursor__LOC__curr__x, cursor__LOC__curr__y);   
            draw__ACTIONMENU(1);
            draw__CHIPS();
            draw__HANDS();

        }else if (gameSTATE == STATE.p2__playing)
        {   
            update__SINGLEDEAL();
            update__CPU();
            draw__GAMECURSOR(cursorLOC__p02__x, cursorLOC__p02__y);

            if(!game__vsCPU)
            {
                draw__MENUCURSOR(cursor__LOC__curr__x, cursor__LOC__curr__y);               
                draw__ACTIONMENU(2);
            }

            draw__CHIPS();
            draw__HANDS();
        }else if(gameSTATE == STATE.checkWINNER)
        {
            // console.log(`player 1 hand --> ${p1__hand__value}, player 2 hand --> ${p2__hand__value}`);
            const winning_player = get__WINNINGPLAYER();

            if(winning_player == 1)
            {
                draw__GAMECURSOR(cursorLOC__p01__x, cursorLOC__p01__y);
            }else if(winning_player == 2)
            {
                draw__GAMECURSOR(cursorLOC__p02__x, cursorLOC__p02__y);
            }else
            {
                draw__GAMECURSOR(cursorLOC__p01__x, cursorLOC__p01__y);
                draw__GAMECURSOR(cursorLOC__p02__x, cursorLOC__p02__y);

                // console.log("HANDS EQUAL, PUSH!! ! ");
            }

            draw__CHIPS();
            draw__HANDS();

            // reset values
            /*

            */
        }

        draw__HANDAMOUNTS();

        c.restore();

        draw__BETTINGMETERS();
        draw__DEVILHANDS(view);
        draw__speechBUBBLE();

        if(rules__showing)
        {
            draw__RULESOVERLAY();
        }
    }

    //RECURRR R R daaa a a a t
    requestAnimationFrame(draw);        
}
