//shuffle array --> (FISHER-YATES SHUFFLE)
//https://bost.ocks.org/mike/shuffle/
//---------------------------------------------------
function shuffle(array)
{
    let m = array.length, t, i;
    //while there are things to shuffle
    while(m)
    {
        //random element from smaller array
        i = Math.floor(Math.random() * m--);
        //last element #
        t = array[m];
        
        //swap elements
        array[m] = array[i];
        array[i] = t;
    }

    return array;
}
//---------------------------------------------------

function draw__HANDS()
{
    if(round__cleanupACTIVE)
    {
        update__ROUNDCLEANUP();
        return;
    }

    for(let i = 0; i < p1__hand.length; i++)
    {
        if(p1__hand[i].dealANIMATING){ continue; }

        if(!p1__hand[i].flipCOMPLETE)
        {
            p1__hand[i].move(cardLOC__p1__x[i], cardLOC__p1__y[i], () => {p1__hand[i].flip()});
        }

        p1__hand[i].draw();    
    } 

    for(let i = 0; i < p2__hand.length; i++)
    {
        if(p2__hand[i].dealANIMATING){ continue; }

        if(!p2__hand[i].flipCOMPLETE)
        {
            p2__hand[i].move(cardLOC__p2__x[i], cardLOC__p2__y[i], () => {p2__hand[i].flip()});
        }

        p2__hand[i].draw();    
    } 
}

function draw__INITIALHANDS_SEQUENCE()
{
    if(rules__showing){ return false; }

    const deal_order = [
        { card: p1__hand[0], x: cardLOC__p1__x[0], y: cardLOC__p1__y[0], angle: -0.20 },
        { card: p1__hand[1], x: cardLOC__p1__x[1], y: cardLOC__p1__y[1], angle: -0.12 },
        { card: p2__hand[0], x: cardLOC__p2__x[0], y: cardLOC__p2__y[0], angle: 0.20 },
        { card: p2__hand[1], x: cardLOC__p2__x[1], y: cardLOC__p2__y[1], angle: 0.12 },
    ];

    for(let i = 0; i < deal__sequenceINDEX; i++)
    {
        const dealt_card = deal_order[i]?.card;
        if(!dealt_card){ continue; }

        dealt_card.dealANIMATING = false;
        dealt_card.x = deal_order[i].x;
        dealt_card.y = deal_order[i].y;
        dealt_card.angle = 0;

        if(!dealt_card.flipCOMPLETE)
        {
            dealt_card.flip();
        }

        dealt_card.draw();
    }

    const active_deal = deal_order[deal__sequenceINDEX];
    if(!active_deal)
    {
        return true;
    }

    const active_card = active_deal.card;
    const progress = Math.min(deal__cardTIMER / DEAL__cardDURATION, 1);
    const throw_progress = Math.max(0, (progress - DEAL__pinchEND) / (1 - DEAL__pinchEND));
    const eased_throw = ease__outCUBIC(throw_progress);

    if(progress < DEAL__pinchEND)
    {
        active_card.dealANIMATING = true;
        active_card.x = DECK__spawn__x;
        active_card.y = DECK__spawn__y;
        active_card.angle = -0.08;
    }else
    {
        active_card.dealANIMATING = true;
        active_card.x = lerp(DECK__spawn__x, active_deal.x, eased_throw);
        active_card.y = lerp(DECK__spawn__y, active_deal.y, eased_throw) - (Math.sin(Math.PI * eased_throw) * 88);
        active_card.angle = lerp(active_deal.angle, 0, eased_throw);
    }

    if(progress >= 0.88 && !active_card.flipCOMPLETE)
    {
        active_card.flip();
    }

    if(progress >= 1)
    {
        active_card.x = active_deal.x;
        active_card.y = active_deal.y;
        active_card.angle = 0;
        active_card.dealANIMATING = false;
        play_AUDIO('card_placed');

        if(deal__sequenceINDEX < 2)
        {
            p1__hand__value += active_card.value;
            play__HANDSTATUSSFX(p1__hand__value);
        }else
        {
            p2__hand__value += active_card.value;
            play__HANDSTATUSSFX(p2__hand__value);
        }

        deal__sequenceINDEX++;
        deal__cardTIMER = 0;
    }else
    {
        deal__cardTIMER++;
    }

    return deal__sequenceINDEX >= deal_order.length;
}

function start__SINGLEDEAL(card, x, y, angle, next_state)
{
    card.dealANIMATING = true;
    deal__singleCARD = { card, x, y, angle };
    deal__singleTIMER = 0;
    deal__nextSTATE = next_state;
}

function reset__PLAYCURSOR()
{
    cursor__LOC__curr__x = cursorLOC__menu01__x;
    cursor__LOC__curr__y = cursorLOC__menu01__y;
}

function get__PLAYORDER()
{
    return round__startingPLAYER == 1 ? [1, 2, 1, 2] : [2, 1, 2, 1];
}

function get__SUDDENPLAYORDER()
{
    return round__startingPLAYER == 1 ? [1, 2] : [2, 1];
}

function get__PLAYSTATEFORPLAYER(player_number)
{
    return player_number == 1 ? STATE.p1__playing : STATE.p2__playing;
}

function get__NEXTPLAYSTATE()
{
    if(sudden__active)
    {
        const sudden_order = get__SUDDENPLAYORDER();
        return sudden__turnINDEX >= sudden_order.length
        ? STATE.checkWINNER
        : get__PLAYSTATEFORPLAYER(sudden_order[sudden__turnINDEX]);
    }

    const play_order = get__PLAYORDER();
    return round__turnINDEX >= play_order.length
    ? STATE.checkWINNER
    : get__PLAYSTATEFORPLAYER(play_order[round__turnINDEX]);
}

function can__PLAYERHIT(player_number)
{
    if(sudden__active)
    {
        const sudden_done = player_number == 1 ? player_1__suddenDONE : player_2__suddenDONE;
        const hand = player_number == 1 ? p1__hand : p2__hand;
        return !sudden_done && hand.length < 5;
    }

    const turn_count = player_number == 1 ? player_1__turnCOUNT : player_2__turnCOUNT;
    const hand = player_number == 1 ? p1__hand : p2__hand;
    return turn_count < 2 && hand.length < 3;
}

function can__PLAYERDOUBLEDOWN(player_number)
{
    if(sudden__active){ return false; }

    const turn_count = player_number == 1 ? player_1__turnCOUNT : player_2__turnCOUNT;
    const doubled = player_number == 1 ? player_1__doubled : player_2__doubled;
    const hand = player_number == 1 ? p1__hand : p2__hand;
    return turn_count == 1 && !doubled && hand.length >= 3;
}

function register__PLAYERACTION(player_number, used_double = false)
{
    if(sudden__active)
    {
        if(player_number == 1)
        {
            player_1__suddenDONE = true;
        }else
        {
            player_2__suddenDONE = true;
        }

        sudden__turnINDEX++;
        return;
    }

    if(player_number == 1)
    {
        player_1__turnCOUNT++;
        if(used_double){ player_1__doubled = true; }
    }else
    {
        player_2__turnCOUNT++;
        if(used_double){ player_2__doubled = true; }
    }

    round__turnINDEX++;
}

function start__ROUNDCLEANUP()
{
    if(round__cleanupACTIVE){ return; }

    apply__ROUNDRESULTS();
    round__cleanupACTIVE = true;
    round__cleanupTIMER = 0;
    deal__singleCARD = null;
    deal__singleTIMER = 0;
    deal__nextSTATE = null;

    for(const card of [...p1__hand, ...p2__hand])
    {
        card.dealANIMATING = false;
        card.angle = 0;
    }

    play_AUDIO('previous_cards_disappear');
}

function update__ROUNDCLEANUP()
{
    const cleanup_cards = [...p1__hand, ...p2__hand];
    const stagger_frames = 9;
    const travel_frames = 28;
    let cleanup_complete = true;

    for(let i = 0; i < cleanup_cards.length; i++)
    {
        const card = cleanup_cards[i];
        const start_delay = i * stagger_frames;
        const progress = Math.min(Math.max((round__cleanupTIMER - start_delay) / travel_frames, 0), 1);

        if(progress <= 0)
        {
            card.draw();
            cleanup_complete = false;
            continue;
        }

        const eased = ease__outCUBIC(progress);
        card.x = lerp(card.x, DECK__spawn__x, eased);
        card.y = lerp(card.y, DECK__spawn__y, eased) - (Math.sin(Math.PI * eased) * 36);
        card.angle = lerp(card.angle, 0, eased);

        // Flip back toward the card back during the return.
        if(progress > 0.2 && card.SHOWING)
        {
            if(card.w > 3)
            {
                card.w -= Math.max(card.w / rot_divider, 3);
            }else
            {
                card.SHOWING = false;
            }
        }

        if(!card.SHOWING && card.w < (card.img_w * card.scale_factor))
        {
            card.w += Math.max(card.w / rot_divider, 3);
            if(card.w > (card.img_w * card.scale_factor))
            {
                card.w = card.img_w * card.scale_factor;
            }
        }

        card.draw();

        if(progress < 1 || Math.abs(card.x - DECK__spawn__x) > 1 || Math.abs(card.y - DECK__spawn__y) > 1)
        {
            cleanup_complete = false;
        }
    }

    round__cleanupTIMER++;

    if(cleanup_complete)
    {
        round__cleanupACTIVE = false;
        round__cleanupTIMER = 0;

        if(match__winner)
        {
            game__RESET();
            match__finalACTIVE = true;
            gameSTATE = STATE.checkWINNER;
            speech__currentKEY = null;
            speech__displayKEY = null;
            speech__queuedKEY = null;
            speech__timer = 0;
            speech__alpha = 0;
            speech__rise = 0;
            return;
        }

        round__startingPLAYER = round__startingPLAYER == 1 ? 2 : 1;
        gameSTATE = STATE.p1__betting;
        game__RESET();
    }
}

function update__SINGLEDEAL()
{
    if(rules__showing){ return false; }
    if(!deal__singleCARD){ return false; }

    const active_card = deal__singleCARD.card;
    const progress = Math.min(deal__singleTIMER / DEAL__cardDURATION, 1);
    const throw_progress = Math.max(0, (progress - DEAL__pinchEND) / (1 - DEAL__pinchEND));
    const eased_throw = ease__outCUBIC(throw_progress);

    if(progress < DEAL__pinchEND)
    {
        active_card.x = DECK__spawn__x;
        active_card.y = DECK__spawn__y;
        active_card.angle = -0.08;
    }else
    {
        active_card.x = lerp(DECK__spawn__x, deal__singleCARD.x, eased_throw);
        active_card.y = lerp(DECK__spawn__y, deal__singleCARD.y, eased_throw) - (Math.sin(Math.PI * eased_throw) * 88);
        active_card.angle = lerp(deal__singleCARD.angle, 0, eased_throw);
    }

    if(progress >= 0.86 && !active_card.flipCOMPLETE)
    {
        active_card.flip();
    }

    if(progress >= 1 && active_card.flipCOMPLETE)
    {
        active_card.x = deal__singleCARD.x;
        active_card.y = deal__singleCARD.y;
        active_card.angle = 0;
        active_card.dealANIMATING = false;
        play_AUDIO('card_placed');

        let landed_hand_value = 0;

        if(active_card.x < GAME__w/2)
        {
            p1__hand__value += active_card.value;
            landed_hand_value = p1__hand__value;
        }else
        {
            p2__hand__value += active_card.value;
            landed_hand_value = p2__hand__value;
        }

        play__HANDSTATUSSFX(landed_hand_value);

        deal__singleCARD = null;
        deal__singleTIMER = 0;
        reset__PLAYCURSOR();

        if(deal__nextSTATE != null)
        {
            gameSTATE = deal__nextSTATE;
            deal__nextSTATE = null;
        }

        return false;
    }

    deal__singleTIMER++;
    return true;
}

function get__DEFAULTBET(stack_value)
{
    if(stack_value <= 0){ return 0; }
    return Math.min(BET__default, stack_value);
}

function start__SUDDENDEATHROUND()
{
    sudden__active = true;
    sudden__turnINDEX = 0;
    player_1__suddenDONE = false;
    player_2__suddenDONE = false;
    speech__currentKEY = null;
    speech__displayKEY = null;
    speech__queuedKEY = null;
    speech__timer = 0;
    speech__alpha = 0;
    speech__rise = 0;
    reset__PLAYCURSOR();
    gameSTATE = get__NEXTPLAYSTATE();
}

function setup__MATCHFROMTITLE()
{
    game__vsCPU = title__modeITEM == 0;
    game__targetCHIPS = TARGET__options[title__goalITEM] || TARGET__options[1];
    round__startingPLAYER = next__matchSTARTER;
    next__matchSTARTER = next__matchSTARTER == 1 ? 2 : 1;
    player_1__stack = DEBUG__startSTACK;
    player_2__stack = DEBUG__startSTACK;
    player_1__bet = get__DEFAULTBET(player_1__stack);
    player_2__bet = get__DEFAULTBET(player_2__stack);
    match__winner = 0;
    cpu__turnTIMER = 0;
    game__RESET();
}

function get__MATCHWINNER()
{
    if(player_1__stack <= 0 && player_2__stack > player_1__stack){ return 2; }
    if(player_2__stack <= 0 && player_1__stack > player_2__stack){ return 1; }
    if(player_1__stack >= game__targetCHIPS && player_1__stack > player_2__stack){ return 1; }
    if(player_2__stack >= game__targetCHIPS && player_2__stack > player_1__stack){ return 2; }

    return 0;
}

function clamp__BETS()
{
    player_1__stack = Math.max(CREDIT__min, Math.min(player_1__stack, CREDIT__max));
    player_2__stack = Math.max(CREDIT__min, Math.min(player_2__stack, CREDIT__max));
    player_1__bet = Math.max(0, Math.min(player_1__bet, player_1__stack));
    player_2__bet = Math.max(0, Math.min(player_2__bet, player_2__stack));
}

function do__PLAYERHIT(player_number)
{
    play_AUDIO('menu_confirm');
    register__PLAYERACTION(player_number);

    if(player_number == 1)
    {
        p1__hand.push(deck[0]);
        const target_index = sudden__active ? 4 : 2;
        start__SINGLEDEAL(deck[0], cardLOC__p1__x[target_index], cardLOC__p1__y[target_index], -0.18, get__NEXTPLAYSTATE());
    }else
    {
        p2__hand.push(deck[0]);
        const target_index = sudden__active ? 4 : 2;
        start__SINGLEDEAL(deck[0], cardLOC__p2__x[target_index], cardLOC__p2__y[target_index], 0.18, get__NEXTPLAYSTATE());
    }

    deck.splice(0, 1);
}

function do__PLAYERDOUBLEDOWN(player_number)
{
    play_AUDIO('menu_confirm');
    register__PLAYERACTION(player_number, true);

    if(player_number == 1)
    {
        player_1__bet = Math.min(player_1__bet * 2, player_1__stack);
    }else
    {
        player_2__bet = Math.min(player_2__bet * 2, player_2__stack);
    }

    if(player_number == 1)
    {
        p1__hand.push(deck[0]);
        start__SINGLEDEAL(deck[0], cardLOC__p1__x[3], cardLOC__p1__y[3], -0.14, get__NEXTPLAYSTATE());
    }else
    {
        p2__hand.push(deck[0]);
        start__SINGLEDEAL(deck[0], cardLOC__p2__x[3], cardLOC__p2__y[3], 0.14, get__NEXTPLAYSTATE());
    }

    deck.splice(0, 1);
}

function do__PLAYERSTAND(player_number)
{
    play_AUDIO('menu_confirm');
    reset__PLAYCURSOR();
    register__PLAYERACTION(player_number);
    gameSTATE = get__NEXTPLAYSTATE();
}

function update__CPU()
{
    if(rules__showing || !game__vsCPU || gameSTATE != STATE.p2__playing || deal__singleCARD || round__cleanupACTIVE){ return; }

    cpu__turnTIMER++;
    if(cpu__turnTIMER < 24){ return; }
    cpu__turnTIMER = 0;

    const cpu_value              = p2__hand__value;
    const player_value           = p1__hand__value;
    const trailing               = cpu_value < player_value;
    const can_hit                = can__PLAYERHIT(2);
    const can_double             = can__PLAYERDOUBLEDOWN(2);
    const remaining_cards        = deck.length || 1;
    const negative_cards         = deck.filter((card) => card.value < 0).length;
    const helpful_negative_ratio = negative_cards / remaining_cards;
    const big_trailing           = cpu_value + 2 < player_value;
    const danger_value           = Math.max(cpu_value - 17, 0);
    const can_be_saved           = helpful_negative_ratio > 0.22 || danger_value <= 2;
    const first_turn             = player_2__turnCOUNT == 0;
    const low_stack              = player_2__stack < 1000;
    const fragile_stack          = player_2__stack <= 600;
    const double_to_all_in       = player_2__bet * 2 >= player_2__stack;
    const can_lose_on_double     = (player_2__bet >= player_2__stack) || (double_to_all_in && player_2__stack <= player_1__stack);
    const cautious_double        = low_stack || fragile_stack || can_lose_on_double;

    if(sudden__active)
    {
        const cpu_distance = Math.abs(17 - cpu_value);
        const player_distance = Math.abs(17 - p1__hand__value);

        if(
            can_hit &&
            (
                cpu_distance > player_distance ||
                cpu_value < 15 ||
                (helpful_negative_ratio > 0.25 && Math.random() < 0.7)
            )
        )
        {
            do__PLAYERHIT(2);
            return;
        }

        do__PLAYERSTAND(2);
        return;
    }

    if(first_turn && can_hit)
    {
        if(
            cpu_value <= 8 ||
            (cpu_value <= 12 && trailing) ||
            (cpu_value <= 14 && (big_trailing || helpful_negative_ratio > 0.16)) ||
            (cpu_value <= 17 && helpful_negative_ratio > 0.34 && Math.random() < 0.78) ||
            (cpu_value > 17 && can_be_saved && Math.random() < 0.68)
        )
        {
            do__PLAYERHIT(2);
            return;
        }

        do__PLAYERSTAND(2);
        return;
    }

    if(can_double)
    {
        if(
            (
                !cautious_double &&
                (
                    cpu_value <= 10 ||
                    (cpu_value <= 14 && trailing && !low_stack) ||
                    (cpu_value <= 15 && big_trailing && helpful_negative_ratio > 0.18) ||
                    (cpu_value <= 17 && helpful_negative_ratio > 0.34 && Math.random() < 0.42) ||
                    (cpu_value > 17 && can_be_saved && !fragile_stack && Math.random() < 0.3)
                )
            ) ||
            (
                cautious_double &&
                (
                    (cpu_value <= 8 && big_trailing && helpful_negative_ratio > 0.24 && Math.random() < 0.5) ||
                    (cpu_value > 17 && can_be_saved && !can_lose_on_double && Math.random() < 0.18)
                )
            )
        )
        {
            do__PLAYERDOUBLEDOWN(2);
            return;
        }

        do__PLAYERSTAND(2);
        return;
    }

    if(can_hit)
    {
        if(
            cpu_value <= 10 ||
            (cpu_value <= 14 && trailing) ||
            (cpu_value <= 17 && helpful_negative_ratio > 0.3 && Math.random() < 0.58) ||
            (cpu_value > 17 && can_be_saved && Math.random() < 0.62)
        )
        {
            do__PLAYERHIT(2);
            return;
        }

        do__PLAYERSTAND(2);
    }
}

function get__CPUBET()
{
    const distance_to_target = Math.max(game__targetCHIPS - player_2__stack, 0);
    const low_stack = player_2__stack < 1000;
    const fragile_stack = player_2__stack <= 600;
    const pressure_multiplier = low_stack ? 0.08 : 0.12;
    const pressure_bet = Math.min(
        player_2__stack,
        Math.max(BET__default, Math.ceil(distance_to_target * pressure_multiplier / CREDIT__step) * CREDIT__step)
    );
    const compare_multiplier = low_stack ? 1.0 : 1.1;
    const compare_bet = Math.min(
        player_2__stack,
        Math.max(BET__default, Math.ceil(player_1__bet * compare_multiplier / CREDIT__step) * CREDIT__step)
    );
    const conservative_cap = fragile_stack
    ? Math.max(BET__default, Math.floor(player_2__stack * 0.2 / CREDIT__step) * CREDIT__step)
    : low_stack
    ? Math.max(BET__default, Math.floor(player_2__stack * 0.35 / CREDIT__step) * CREDIT__step)
    : player_2__stack;

    return Math.max(
        BET__default,
        Math.min(player_2__stack, conservative_cap, Math.max(pressure_bet, compare_bet))
    );
}

function update__CPUBETTING()
{
    if(rules__showing || !game__vsCPU || gameSTATE != STATE.p2__betting || round__cleanupACTIVE || deal__singleCARD){ return; }

    cpu__turnTIMER++;
    if(cpu__turnTIMER < 18){ return; }

    cpu__turnTIMER = 0;
    player_2__bet = get__CPUBET();
    clamp__BETS();
    play_AUDIO('menu_confirm');
    play_AUDIO('new_round');
    reset__PLAYCURSOR();
    gameSTATE = STATE.initial_HANDS;
}

function apply__ROUNDRESULTS()
{
    if(round__payoutAPPLIED){ return; }

    const winning_player = get__WINNINGPLAYER();

    if(winning_player == 1)
    {
        player_1__stack += player_2__bet;
        player_2__stack -= player_2__bet;
    }else if(winning_player == 2)
    {
        player_2__stack += player_1__bet;
        player_1__stack -= player_1__bet;
    }

    clamp__BETS();
    match__winner = get__MATCHWINNER();
    round__payoutAPPLIED = true;
}

function return__TOTITLE()
{
    match__finalACTIVE = false;
    match__winner      = 0;
    gameMODE           = MODE.title;
    gameSTATE          = STATE.p1__betting;
    player_1__stack    = CREDIT__min;
    player_2__stack    = CREDIT__min;
    player_1__bet      = BET__default;
    player_2__bet      = BET__default;
    title__cOPTION     = 0;
    title__cITEM       = 0;
    title__modeITEM    = 0;
    title__goalITEM    = 0;
    game__RESET();
}

function game__RESET()
{
    for(let i = 0; i < p1__hand.length; i++)
    {
        
        deck.push(p1__hand[i]);
    }

    for(let i = 0; i < p2__hand.length; i++)
    {
        deck.push(p2__hand[i]);
    }

    for(let i = 0; i < deck.length; i++)
    {
        deck[i].SHOWING = false;
        deck[i].flipCOMPLETE = false;
        deck[i].x = DECK__spawn__x;
        deck[i].y = DECK__spawn__y;
        deck[i].w = deck[i].img_w * deck[i].scale_factor;
        deck[i].angle = 0;
        deck[i].dealANIMATING = false;
    }

    console.log(deck.length);
    p1__hand = [];
    p2__hand = [];
    p1__hand__value = 0;
    p2__hand__value = 0;
    speech__currentKEY = null;
    speech__displayKEY = null;
    speech__queuedKEY = null;
    speech__timer = 0;
    speech__alpha = 0;
    speech__rise = 0;
    deal__sequenceINDEX = 0;
    deal__cardTIMER = 0;
    deal__singleCARD = null;
    deal__singleTIMER = 0;
    deal__nextSTATE = null;
    round__turnINDEX = 0;
    player_1__turnCOUNT = 0;
    player_2__turnCOUNT = 0;
    player_1__doubled = false;
    player_2__doubled = false;
    sudden__active = false;
    sudden__turnINDEX = 0;
    player_1__suddenDONE = false;
    player_2__suddenDONE = false;
    round__cleanupACTIVE = false;
    round__cleanupTIMER = 0;
    round__payoutAPPLIED = false;
    cpu__turnTIMER = 0;
    player_1__bet = get__DEFAULTBET(player_1__stack);
    player_2__bet = get__DEFAULTBET(player_2__stack);
    clamp__BETS();
    reset__PLAYCURSOR();
    shuffle(deck);
}
