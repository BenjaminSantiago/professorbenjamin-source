function mode__TITLE()
{   
    const title_y = canvas.height/2 - 190;

    start.x = canvas.width/2 - start.w/2;
    start.y = title_y + 180;

    //draw bg rect
    c.fillStyle = palette.BLUE_1;
    c.fillRect(0, 0, canvas.width, canvas.height);

    draw__WAVYtitle("APOPHENIA", title_y, Math.min(0.32, (canvas.width - 140) / 2200));
    
    //button
    start.draw();
}

function mode__STORY()
{
    story_step_timer++;

    if(!story_wall_ready)
    {
        build__STORYwall();
    }

    if(story_step < 4)
    {
        draw__STORYwall();
    }else
    {
        draw__STORYfallingWords();
    }

    if(story_step == 0)
    {
        animate__STORYbuild();
        if(attract_mode && story__SHOWarrow() && story_step_timer > 24)
        {
            advance__STORY(true);
        }
    }else if(story_step == 1 || story_step == 2)
    {
        if(attract_mode && story_step_timer > 36)
        {
            advance__STORY(true);
        }
    }else if(story_step == 3)
    {
        animate__STORYburst();

        if(story_step_timer > 54)
        {
            advance__STORY(true);
        }
    }else if(story_step == 4)
    {
        animate__STORYfallingWords();

        if(story__WORDSdone())
        {
            if(attract_mode)
            {
                attract_mode = false;
                idle_frames = 0;
                gameMODE = MODE.title;
            }else
            {
                enter__PLAYERselect();
            }
        }
    }

    if(story__SHOWarrow())
    {
        position__STORYarrow();
        story_to_player.draw();
    }
}

function mode__playerSELECT()
{
    c.fillStyle = story_bg_blue;
    c.fillRect(0, 0, canvas.width, canvas.height);

    const panel_rect = get__PLAYERselectPanelRect();
    c.drawImage(text_player_select, panel_rect.x, panel_rect.y, panel_rect.w, panel_rect.h);
    const heading_text = player_select_turn == 1 ? "PLAYER ONE" : "PLAYER TWO";
    draw__LETTERline(heading_text, panel_rect.y - 50, 0.22);

    const cards = get__PLAYERselectCards();
    for(let i = 0; i < cards.length; i++)
    {
        const card = cards[i];
        const hovered = mouse_x >= card.x && mouse_x <= card.x + card.w && mouse_y >= card.y && mouse_y <= card.y + card.h;
        const active = hovered || player_select_choice == card.name;

        c.save();
        c.fillStyle = active ? "#de6f2b" : "#fff7d9";
        c.strokeStyle = active ? "#de6f2b" : "#f4ca2c";
        c.lineWidth = active ? 10 : 6;
        roundRect(c, card.x, card.y, card.w, card.h, 24);
        c.fill();
        c.stroke();
        c.restore();

        const sprite = card.name == "kai" ? sprites__kai__RED[0] : sprites__shmo__BLUE[0];
        const sprite_h = card.h * 0.34;
        const sprite_w = sprite_h * (190/190);
        c.drawImage(sprite, card.x + card.w/2 - sprite_w/2, card.y + 62, sprite_w, sprite_h);

        c.fillStyle = active ? "#fff7d9" : "#000000";
        c.textAlign = "center";
        c.font = `900 ${Math.floor(card.w * 0.12)}px Arial Black`;
        c.fillText(card.label, card.x + card.w/2, card.y + card.h - 28);
        c.textAlign = "start";
    }
}

function mode__gameOVER()
{
    restart.x = canvas.width/2 - restart.w/2;
    restart.y = canvas.height/2 + 220;

    c.fillStyle = palette.BLUE_1;
    c.fillRect(0, 0, canvas.width, canvas.height);

    draw__LETTERline("GAME OVER", canvas.height/2 - 205, 0.34);

    const winner_text = winner == 1 ? "PLAYER ONE WINS" : "PLAYER TWO WINS";
    draw__LETTERline(winner_text, canvas.height/2 + 40 - (canvas.height * 0.1), 0.28);
    restart.draw();
}

const gameover_palette = [
    "#cc6b74",
    "#45588f",
    "#3f67b7",
    "#275d9b",
    "#2f356e"
];
const story_bg_blue = "#253b87";

function draw__LETTERline(text, y, scale_factor)
{
    const chars = text.split("");
    const spacing = 18;
    const colors = get__GAMEOVERlineColors(text);
    let total_width = 0;

    for(let i = 0; i < chars.length; i++)
    {
        if(chars[i] == " ")
        {
            total_width += 80 * scale_factor;
            continue;
        }

        const idx = alphabet.indexOf(chars[i]);
        if(idx >= 0 && letter_w[idx])
        {
            total_width += (letter_w[idx] * scale_factor) + spacing;
        }
    }

    total_width = Math.max(0, total_width - spacing);
    let x = canvas.width/2 - total_width/2;

    for(let i = 0; i < chars.length; i++)
    {
        if(chars[i] == " ")
        {
            x += 80 * scale_factor;
            continue;
        }

            const idx = alphabet.indexOf(chars[i]);
        if(idx >= 0)
        {
            const draw_w = letter_w[idx] * scale_factor;
            const draw_h = letter_h[idx] * scale_factor;
            draw__TINTEDletter(idx, x, y, draw_w, draw_h, "#FFFFFF");
            x += draw_w + spacing;
        }
    }
}

function draw__WAVYtitle(text, y, scale_factor)
{
    const chars = text.split("");
    const spacing = 10;
    const wave_amplitude = 16;
    const wave_frequency = 0.65;
    const wave_phase = Date.now() * 0.006;
    let total_width = 0;

    for(let i = 0; i < chars.length; i++)
    {
        const idx = alphabet.indexOf(chars[i]);
        if(idx >= 0 && letter_w[idx])
        {
            total_width += (letter_w[idx] * scale_factor) + spacing;
        }
    }

    total_width = Math.max(0, total_width - spacing);
    let x = canvas.width/2 - total_width/2;

    for(let i = 0; i < chars.length; i++)
    {
        const idx = alphabet.indexOf(chars[i]);
        if(idx < 0)
        {
            continue;
        }

        const draw_w = letter_w[idx] * scale_factor;
        const draw_h = letter_h[idx] * scale_factor;
        const offset_y = Math.sin(wave_phase + (i * wave_frequency)) * wave_amplitude;
        draw__TINTEDletter(idx, x, y + offset_y, draw_w, draw_h, "#FFFFFF");
        x += draw_w + spacing;
    }
}

function get__GAMEOVERlineColors(text)
{
    if(!gameover_line_colors[text])
    {
        gameover_line_colors[text] = text.split("").map((char) =>
        {
            if(char == " ")
            {
                return null;
            }

            const color_index = Math.floor(Math.random() * gameover_palette.length);
            return gameover_palette[color_index];
        });
    }

    return gameover_line_colors[text];
}

function get__RANDOMpaletteColor()
{
    const color_index = Math.floor(Math.random() * gameover_palette.length);
    return gameover_palette[color_index];
}

const gameover_tint_canvas = document.createElement("canvas");
const gameover_tint_context = gameover_tint_canvas.getContext("2d");

function draw__TINTEDletter(idx, x, y, w, h, fill)
{
    if(!letter_img[idx] || !letter_w[idx] || !letter_h[idx])
    {
        return;
    }

    gameover_tint_canvas.width = letter_w[idx];
    gameover_tint_canvas.height = letter_h[idx];
    gameover_tint_context.clearRect(0, 0, gameover_tint_canvas.width, gameover_tint_canvas.height);
    gameover_tint_context.drawImage(letter_img[idx], 0, 0);
    gameover_tint_context.globalCompositeOperation = "source-in";
    gameover_tint_context.fillStyle = fill;
    gameover_tint_context.fillRect(0, 0, gameover_tint_canvas.width, gameover_tint_canvas.height);
    gameover_tint_context.globalCompositeOperation = "source-over";

    c.drawImage(gameover_tint_canvas, x, y, w, h);
}

function get__STORYrect()
{
    const margin = 48;
    const max_w = canvas.width - (margin * 2);
    const max_h = canvas.height - 96;
    const aspect = 1224 / 792;

    let w = max_w;
    let h = w / aspect;
    if(h > max_h)
    {
        h = max_h;
        w = h * aspect;
    }

    return {
        x: canvas.width/2 - w/2,
        y: canvas.height/2 - h/2 - 10,
        w,
        h
    };
}

function build__STORYwall()
{
    const rect = get__STORYrect();
    const cols = 7;
    const rows = 4;
    const gutter = Math.max(4, rect.w * 0.008);
    const cell_w = (rect.w - gutter * (cols - 1)) / cols;
    const cell_h = (rect.h - gutter * (rows - 1)) / rows;
    const letter_palette = [
        "#cc6b74",
        "#45588f",
        "#3f67b7",
        "#275d9b"
    ];

    story_tiles = [];
    for(let row = 0; row < rows; row++)
    {
        for(let col = 0; col < cols; col++)
        {
            const idx = Math.floor(Math.random() * 26);
            const tile_x = rect.x + col * (cell_w + gutter);
            const tile_y = rect.y + row * (cell_h + gutter);
            story_tiles.push({
                x: tile_x,
                y: tile_y,
                w: cell_w,
                h: cell_h,
                letter_idx: idx,
                tint: letter_palette[Math.floor(Math.random() * letter_palette.length)],
                visible: false,
                pop: 0,
                rotation: (Math.random() - 0.5) * 0.08
            });
        }
    }

    story_tiles.sort(() => Math.random() - 0.5);
    story_wall_ready = true;
}

function animate__STORYbuild()
{
    if(story_step_timer % 4 == 0)
    {
        for(let i = 0; i < story_tiles.length; i++)
        {
            if(!story_tiles[i].visible)
            {
                story_tiles[i].visible = true;
                story_tiles[i].pop = 1;
                break;
            }
        }
    }
}

function draw__STORYwall()
{
    const rect = get__STORYrect();
    c.fillStyle = story_bg_blue;
    c.fillRect(0, 0, canvas.width, canvas.height);
    const jiggle_amount = story_step == 1 ? 2.5 : story_step == 2 ? 7 : 0;
    const wall_alpha = story_step == 3 ? Math.max(0, 1 - (story_step_timer / 22)) : 1;

    for(let i = 0; i < story_tiles.length; i++)
    {
        const tile = story_tiles[i];
        if(!tile.visible)
        {
            continue;
        }

        let scale = 1;
        if(story_step == 2)
        {
            const center_x = rect.x + rect.w/2;
            const dist = Math.abs((tile.x + tile.w/2) - center_x) / rect.w;
            scale = Math.max(0.82, 1 - (0.35 * (1 - Math.min(1, dist * 2.2))));
        }

        if(tile.pop > 0)
        {
            scale += tile.pop * 0.18;
            tile.pop = Math.max(0, tile.pop - 0.08);
        }

        const jitter_x = jiggle_amount > 0 ? (Math.random() - 0.5) * jiggle_amount : 0;
        const jitter_y = jiggle_amount > 0 ? (Math.random() - 0.5) * jiggle_amount : 0;
        const draw_w = tile.w * scale;
        const draw_h = tile.h * scale;
        const draw_x = tile.x + (tile.w - draw_w)/2 + jitter_x;
        const draw_y = tile.y + (tile.h - draw_h)/2 + jitter_y;

        const letter_scale = Math.min(draw_w / letter_w[tile.letter_idx], draw_h / letter_h[tile.letter_idx]) * 0.92;
        const letter_w_draw = letter_w[tile.letter_idx] * letter_scale;
        const letter_h_draw = letter_h[tile.letter_idx] * letter_scale;
        c.save();
        c.globalAlpha = wall_alpha;
        c.translate(draw_x + draw_w/2, draw_y + draw_h/2);
        c.rotate(tile.rotation);
        draw__TINTEDletter(
            tile.letter_idx,
            -letter_w_draw/2,
            -letter_h_draw/2,
            letter_w_draw,
            letter_h_draw,
            tile.tint
        );
        c.restore();
    }

    if(story_step >= 1)
    {
        draw__STORYcrack();
    }
}

function draw__STORYcrack()
{
    const rect = get__STORYrect();

    if(story_step == 1)
    {
        const crack_h = rect.h * 0.66;
        const crack_w = crack_h * (crack_1.width / crack_1.height);
        c.drawImage(crack_1, rect.x + rect.w/2 - crack_w/2, rect.y + rect.h/2 - crack_h/2, crack_w, crack_h);
    }else if(story_step == 2)
    {
        const crack_h = rect.h * 1.06;
        const crack_w = crack_h * (crack_2.width / crack_2.height);
        c.drawImage(crack_2, rect.x + rect.w/2 - crack_w/2, rect.y + rect.h/2 - crack_h/2, crack_w, crack_h);
    }else if(story_step == 3)
    {
        const crack_w = rect.w * 0.78;
        const crack_h = rect.h * 0.95;
        c.drawImage(crack_3, rect.x + rect.w/2 - crack_w/2, rect.y + rect.h/2 - crack_h/2, crack_w, crack_h);

        for(let i = 0; i < story_fragments.length; i++)
        {
            const frag = story_fragments[i];
            const draw_w = letter_w[frag.letter_idx] * frag.scale;
            const draw_h = letter_h[frag.letter_idx] * frag.scale;
            const min_scale = frag.base_scale * 0.22;
            const fade_progress = Math.max(0, Math.min(1, (frag.scale - min_scale) / (frag.base_scale - min_scale)));

            c.save();
            c.globalAlpha = fade_progress;
            c.translate(frag.x, frag.y);
            c.rotate(frag.rotation);
            draw__TINTEDletter(frag.letter_idx, -draw_w/2, -draw_h/2, draw_w, draw_h, frag.color);
            c.restore();
        }
    }
}

function build__STORYfragments()
{
    const rect = get__STORYrect();
    story_fragments = [];

    for(let i = 0; i < story_tiles.length; i++)
    {
        const tile = story_tiles[i];
        if(!tile.visible)
        {
            continue;
        }

        const start_x = tile.x + tile.w/2;
        const start_y = tile.y + tile.h/2;
        const angle = Math.random() * Math.PI * 2;
        const spread_distance = rect.w * (0.16 + Math.random() * 0.28);
        story_fragments.push({
            letter_idx: tile.letter_idx,
            x: start_x,
            y: start_y,
            spread_x: start_x + Math.cos(angle) * spread_distance,
            spread_y: start_y + Math.sin(angle) * spread_distance * 0.72,
            fall_x: canvas.width/2 + (Math.random() - 0.5) * 80,
            fall_y: canvas.height/2 + (Math.random() - 0.5) * 80,
            rotation: (Math.random() - 0.5) * 1.6,
            rotation_speed: (Math.random() - 0.5) * 0.08,
            scale: Math.min(tile.w / letter_w[tile.letter_idx], tile.h / letter_h[tile.letter_idx]) * 0.92,
            base_scale: Math.min(tile.w / letter_w[tile.letter_idx], tile.h / letter_h[tile.letter_idx]) * 0.92,
            color: tile.tint
        });
    }
}

function animate__STORYburst()
{
    for(let i = 0; i < story_fragments.length; i++)
    {
        const frag = story_fragments[i];
        if(story_step_timer < 18)
        {
            frag.x += (frag.spread_x - frag.x) * 0.18;
            frag.y += (frag.spread_y - frag.y) * 0.18;
        }else
        {
            frag.x += (frag.fall_x - frag.x) * 0.18;
            frag.y += (frag.fall_y - frag.y) * 0.22;
            frag.scale += (frag.base_scale * 0.22 - frag.scale) * 0.16;
        }

        frag.rotation += frag.rotation_speed;
    }
}

function draw__STORYtextPanel()
{
    c.fillStyle = story_bg_blue;
    c.fillRect(0, 0, canvas.width, canvas.height);

    const panel_rect = get__STORYrect();
    c.drawImage(text_story, panel_rect.x, panel_rect.y, panel_rect.w, panel_rect.h);

    if(story_step == 4)
    {
    }
}

function build__STORYwords()
{
    const panel_rect = get__STORYrect();
    const center_x = panel_rect.x + panel_rect.w/2;
    const base_y = panel_rect.y + panel_rect.h * 0.62;
    story_words = [
        { text: "DON'T", x: center_x, y: panel_rect.y - 120, target_y: base_y - 110, delay: 0, landed: false, trail: [] },
        { text: "GET", x: center_x, y: panel_rect.y - 120, target_y: base_y - 10, delay: 16, landed: false, trail: [] },
        { text: "CRUSHED", x: center_x, y: panel_rect.y - 120, target_y: base_y + 100, delay: 34, landed: false, trail: [] }
    ];
}

function get__PLAYERselectCards()
{
    const panel_rect = get__PLAYERselectPanelRect();
    const card_w = panel_rect.w * 0.20;
    const card_h = panel_rect.h * 0.44;
    const gap = panel_rect.w * 0.12;
    const start_x = panel_rect.x + panel_rect.w/2 - card_w - gap/2;
    const y = panel_rect.y + panel_rect.h * 0.35;

    return [
        { name: "kai", label: "KAI", x: start_x, y, w: card_w, h: card_h },
        { name: "shmo", label: "SHMO", x: start_x + card_w + gap, y, w: card_w, h: card_h }
    ];
}

function get__PLAYERselectPanelRect()
{
    const rect = get__STORYrect();
    return {
        x: rect.x + rect.w * 0.03,
        y: rect.y + 58,
        w: rect.w * 0.94,
        h: rect.h * 0.9
    };
}

function get__PLAYERselectChoiceAt(x, y)
{
    const cards = get__PLAYERselectCards();
    for(let i = 0; i < cards.length; i++)
    {
        const card = cards[i];
        if(x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h)
        {
            return card.name;
        }
    }

    return null;
}

function choose__PLAYER(name)
{
    if(player_select_turn == 1)
    {
        selected_player_1 = name;
        player_select_turn = 2;
        player_select_choice = "kai";
    }else
    {
        selected_player_2 = name;
        player_select_turn = 1;
        player_select_choice = "kai";
        start__GAME();
    }
}

function animate__STORYfallingWords()
{
    for(let i = 0; i < story_words.length; i++)
    {
        const word = story_words[i];
        if(story_step_timer < word.delay)
        {
            continue;
        }

        if(word.y < word.target_y)
        {
            const drop_speed = Math.min(26, 8 + ((story_step_timer - word.delay) * 0.9));
            word.trail.push({
                x: word.x,
                y: word.y,
                alpha: 0.28
            });
            word.y = Math.min(word.target_y, word.y + drop_speed);
        }else
        {
            word.landed = true;
        }

        for(let j = word.trail.length - 1; j >= 0; j--)
        {
            word.trail[j].alpha -= 0.028;
            if(word.trail[j].alpha <= 0)
            {
                word.trail.splice(j, 1);
            }
        }
    }
}

function draw__STORYfallingWords()
{
    c.fillStyle = story_bg_blue;
    c.fillRect(0, 0, canvas.width, canvas.height);
    const panel_rect = get__STORYrect();

    c.textAlign = "center";
    c.textBaseline = "middle";

    for(let i = 0; i < story_words.length; i++)
    {
        const word = story_words[i];
        if(story_step_timer < word.delay)
        {
            continue;
        }

        const font_size = word.text == "CRUSHED" ? Math.floor(panel_rect.w * 0.11) : Math.floor(panel_rect.w * 0.105);
        c.font = `900 ${font_size}px Arial Black`;

        for(let j = 0; j < word.trail.length; j++)
        {
            c.fillStyle = `rgba(0, 0, 0, ${word.trail[j].alpha})`;
            c.fillText(word.text, word.trail[j].x, word.trail[j].y);
        }

        c.fillStyle = "#000000";
        c.fillText(word.text, word.x, word.y);
    }

    c.textAlign = "start";
    c.textBaseline = "alphabetic";
}

function story__WORDSdone()
{
    return story_words.length > 0 &&
        story_words.every((word) => word.landed) &&
        story_step_timer > 88;
}

function roundRect(ctx, x, y, w, h, r)
{
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function position__STORYarrow()
{
    const rect = get__STORYrect();
    story_to_player.x = rect.x + rect.w - story_to_player.w - 18;
    story_to_player.y = rect.y + rect.h - story_to_player.h - 18;
}

function story__SHOWarrow()
{
    if(gameMODE != MODE.story)
    {
        return false;
    }

    if(story_step == 0)
    {
        return story_tiles.length > 0 && story_tiles.every((tile) => tile.visible);
    }

    if(story_step == 3)
    {
        return false;
    }

    return true;
}

function advance__STORY(force = false)
{
    if(gameMODE != MODE.story)
    {
        return;
    }

    if(!force && !story__SHOWarrow())
    {
        return;
    }

    if(story_step < 4)
    {
        story_step++;
        if(story_step == 3)
        {
            build__STORYfragments();
        }else if(story_step == 4)
        {
            build__STORYwords();
        }
        story_step_timer = 0;
    }else
    {
        enter__PLAYERselect();
    }
}
