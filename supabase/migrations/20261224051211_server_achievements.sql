-- Migration: server_achievements
-- The server awards every achievement when a match is stored, whichever app it
-- was played on. Until now clients were allowed to award their own and none did.
--
-- Rules (local games and guests never count):
--   first_blood  a win                      centurion    100 finished matches
--   on_fire      5 wins in a row            undefeated   10 wins in a row (a draw does not break them)
--   speedster    three boards in line in fewer than 30 moves, both players' counted
--   precision    three boards in line without the rival taking any board
--   showtime     a board taken with only 3 marks of one's own in it
--   defender     20 boards, over all matches, where a rival's line was blocked
--   good_loser   5 matches lost on the board: no resignation, timeout or abandonment
--   terminator   a win against Strategist, the hardest built-in bot
--   early_bird   a match started from 4:00 to 6:59 in the player's time zone
--   traveler     online rivals from 10 countries, taken from their time zone
--   grandmaster  a rating of 2000
--   diamond      a place in the top 100 after 10 rated matches
--
-- The moves of a match against a bot arrive in a second request, so the rules
-- run again when they do. Running them twice gives the same result.
-- To roll back, drop both triggers and recreate the insert
-- policies of user_achievements and match_moves.

-- ─── Where a player is ───────────────────────────────────────────────────────
-- Private: no policy lets a client read it, not even the player's friends.
CREATE TABLE public.player_timezones (
  user_id    uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  timezone   text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.player_timezones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_timezones FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.set_my_timezone(p_timezone text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR p_timezone IS NULL OR length(p_timezone) > 64 THEN
    RETURN;
  END IF;
  BEGIN
    PERFORM now() AT TIME ZONE p_timezone;
  EXCEPTION WHEN invalid_parameter_value THEN
    RETURN;
  END;
  INSERT INTO public.player_timezones AS z (user_id, timezone)
  SELECT id, p_timezone FROM public.profiles WHERE id = auth.uid()
  ON CONFLICT (user_id) DO UPDATE SET timezone = EXCLUDED.timezone, updated_at = now()
    WHERE z.timezone <> EXCLUDED.timezone;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_my_timezone(text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.set_my_timezone(text) TO authenticated;

-- From the IANA time zone database (zone.tab and its aliases).
CREATE TABLE public.timezone_countries (timezone text PRIMARY KEY, country_code text NOT NULL);
ALTER TABLE public.timezone_countries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.timezone_countries FROM PUBLIC, anon, authenticated;
INSERT INTO public.timezone_countries (timezone, country_code)
SELECT unnest(string_to_array(zones, ' ')), country FROM (VALUES
  ('AD', 'Europe/Andorra'),
  ('AE', 'Asia/Dubai'),
  ('AF', 'Asia/Kabul'),
  ('AG', 'America/Antigua'),
  ('AI', 'America/Anguilla'),
  ('AL', 'Europe/Tirane'),
  ('AM', 'Asia/Yerevan'),
  ('AO', 'Africa/Luanda'),
  ('AQ', 'Antarctica/Casey Antarctica/Davis Antarctica/DumontDUrville Antarctica/Mawson Antarctica/McMurdo Antarctica/Palmer Antarctica/Rothera Antarctica/South_Pole Antarctica/Syowa Antarctica/Troll Antarctica/Vostok'),
  ('AR', 'America/Argentina/Buenos_Aires America/Argentina/Catamarca America/Argentina/ComodRivadavia America/Argentina/Cordoba America/Argentina/Jujuy America/Argentina/La_Rioja America/Argentina/Mendoza America/Argentina/Rio_Gallegos America/Argentina/Salta America/Argentina/San_Juan America/Argentina/San_Luis America/Argentina/Tucuman America/Argentina/Ushuaia America/Buenos_Aires America/Catamarca America/Cordoba America/Jujuy America/Mendoza America/Rosario'),
  ('AS', 'Pacific/Pago_Pago Pacific/Samoa US/Samoa'),
  ('AT', 'Europe/Vienna'),
  ('AU', 'Antarctica/Macquarie Australia/ACT Australia/Adelaide Australia/Brisbane Australia/Broken_Hill Australia/Canberra Australia/Currie Australia/Darwin Australia/Eucla Australia/Hobart Australia/LHI Australia/Lindeman Australia/Lord_Howe Australia/Melbourne Australia/NSW Australia/North Australia/Perth Australia/Queensland Australia/South Australia/Sydney Australia/Tasmania Australia/Victoria Australia/West Australia/Yancowinna'),
  ('AW', 'America/Aruba'),
  ('AX', 'Europe/Mariehamn'),
  ('AZ', 'Asia/Baku'),
  ('BA', 'Europe/Sarajevo'),
  ('BB', 'America/Barbados'),
  ('BD', 'Asia/Dacca Asia/Dhaka'),
  ('BE', 'Europe/Brussels'),
  ('BF', 'Africa/Ouagadougou'),
  ('BG', 'Europe/Sofia'),
  ('BH', 'Asia/Bahrain'),
  ('BI', 'Africa/Bujumbura'),
  ('BJ', 'Africa/Porto-Novo'),
  ('BL', 'America/St_Barthelemy'),
  ('BM', 'Atlantic/Bermuda'),
  ('BN', 'Asia/Brunei'),
  ('BO', 'America/La_Paz'),
  ('BQ', 'America/Kralendijk'),
  ('BR', 'America/Araguaina America/Bahia America/Belem America/Boa_Vista America/Campo_Grande America/Cuiaba America/Eirunepe America/Fortaleza America/Maceio America/Manaus America/Noronha America/Porto_Acre America/Porto_Velho America/Recife America/Rio_Branco America/Santarem America/Sao_Paulo Brazil/Acre Brazil/DeNoronha Brazil/East Brazil/West'),
  ('BS', 'America/Nassau'),
  ('BT', 'Asia/Thimbu Asia/Thimphu'),
  ('BW', 'Africa/Gaborone'),
  ('BY', 'Europe/Minsk'),
  ('BZ', 'America/Belize'),
  ('CA', 'America/Atikokan America/Blanc-Sablon America/Cambridge_Bay America/Coral_Harbour America/Creston America/Dawson America/Dawson_Creek America/Edmonton America/Fort_Nelson America/Glace_Bay America/Goose_Bay America/Halifax America/Inuvik America/Iqaluit America/Moncton America/Montreal America/Nipigon America/Pangnirtung America/Rainy_River America/Rankin_Inlet America/Regina America/Resolute America/St_Johns America/Swift_Current America/Thunder_Bay America/Toronto America/Vancouver America/Whitehorse America/Winnipeg America/Yellowknife Canada/Atlantic Canada/Central Canada/Eastern Canada/Mountain Canada/Newfoundland Canada/Pacific Canada/Saskatchewan Canada/Yukon'),
  ('CC', 'Indian/Cocos'),
  ('CD', 'Africa/Kinshasa Africa/Lubumbashi'),
  ('CF', 'Africa/Bangui'),
  ('CG', 'Africa/Brazzaville'),
  ('CH', 'Europe/Zurich'),
  ('CI', 'Africa/Abidjan'),
  ('CK', 'Pacific/Rarotonga'),
  ('CL', 'America/Coyhaique America/Punta_Arenas America/Santiago Chile/Continental Chile/EasterIsland Pacific/Easter'),
  ('CM', 'Africa/Douala'),
  ('CN', 'Asia/Chongqing Asia/Chungking Asia/Harbin Asia/Kashgar Asia/Shanghai Asia/Urumqi'),
  ('CO', 'America/Bogota'),
  ('CR', 'America/Costa_Rica'),
  ('CU', 'America/Havana'),
  ('CV', 'Atlantic/Cape_Verde'),
  ('CW', 'America/Curacao'),
  ('CX', 'Indian/Christmas'),
  ('CY', 'Asia/Famagusta Asia/Nicosia Europe/Nicosia'),
  ('CZ', 'Europe/Prague'),
  ('DE', 'Europe/Berlin Europe/Busingen'),
  ('DJ', 'Africa/Djibouti'),
  ('DK', 'Europe/Copenhagen'),
  ('DM', 'America/Dominica'),
  ('DO', 'America/Santo_Domingo'),
  ('DZ', 'Africa/Algiers'),
  ('EC', 'America/Guayaquil Pacific/Galapagos'),
  ('EE', 'Europe/Tallinn'),
  ('EG', 'Africa/Cairo'),
  ('EH', 'Africa/El_Aaiun'),
  ('ER', 'Africa/Asmara Africa/Asmera'),
  ('ES', 'Africa/Ceuta Atlantic/Canary Europe/Madrid'),
  ('ET', 'Africa/Addis_Ababa'),
  ('FI', 'Europe/Helsinki'),
  ('FJ', 'Pacific/Fiji'),
  ('FK', 'Atlantic/Stanley'),
  ('FM', 'Pacific/Chuuk Pacific/Kosrae Pacific/Pohnpei Pacific/Ponape Pacific/Truk Pacific/Yap'),
  ('FO', 'Atlantic/Faeroe Atlantic/Faroe'),
  ('FR', 'Europe/Paris'),
  ('GA', 'Africa/Libreville'),
  ('GB', 'Europe/Belfast Europe/London'),
  ('GD', 'America/Grenada'),
  ('GE', 'Asia/Tbilisi'),
  ('GF', 'America/Cayenne'),
  ('GG', 'Europe/Guernsey'),
  ('GH', 'Africa/Accra'),
  ('GI', 'Europe/Gibraltar'),
  ('GL', 'America/Danmarkshavn America/Godthab America/Nuuk America/Scoresbysund America/Thule'),
  ('GM', 'Africa/Banjul'),
  ('GN', 'Africa/Conakry'),
  ('GP', 'America/Guadeloupe'),
  ('GQ', 'Africa/Malabo'),
  ('GR', 'Europe/Athens'),
  ('GS', 'Atlantic/South_Georgia'),
  ('GT', 'America/Guatemala'),
  ('GU', 'Pacific/Guam'),
  ('GW', 'Africa/Bissau'),
  ('GY', 'America/Guyana'),
  ('HK', 'Asia/Hong_Kong'),
  ('HN', 'America/Tegucigalpa'),
  ('HR', 'Europe/Zagreb'),
  ('HT', 'America/Port-au-Prince'),
  ('HU', 'Europe/Budapest'),
  ('ID', 'Asia/Jakarta Asia/Jayapura Asia/Makassar Asia/Pontianak Asia/Ujung_Pandang'),
  ('IE', 'Europe/Dublin'),
  ('IL', 'Asia/Jerusalem Asia/Tel_Aviv'),
  ('IM', 'Europe/Isle_of_Man'),
  ('IN', 'Asia/Calcutta Asia/Kolkata'),
  ('IO', 'Indian/Chagos'),
  ('IQ', 'Asia/Baghdad'),
  ('IR', 'Asia/Tehran'),
  ('IS', 'Atlantic/Reykjavik'),
  ('IT', 'Europe/Rome'),
  ('JE', 'Europe/Jersey'),
  ('JM', 'America/Jamaica'),
  ('JO', 'Asia/Amman'),
  ('JP', 'Asia/Tokyo'),
  ('KE', 'Africa/Nairobi'),
  ('KG', 'Asia/Bishkek'),
  ('KH', 'Asia/Phnom_Penh'),
  ('KI', 'Pacific/Enderbury Pacific/Kanton Pacific/Kiritimati Pacific/Tarawa'),
  ('KM', 'Indian/Comoro'),
  ('KN', 'America/St_Kitts'),
  ('KP', 'Asia/Pyongyang'),
  ('KR', 'Asia/Seoul'),
  ('KW', 'Asia/Kuwait'),
  ('KY', 'America/Cayman'),
  ('KZ', 'Asia/Almaty Asia/Aqtau Asia/Aqtobe Asia/Atyrau Asia/Oral Asia/Qostanay Asia/Qyzylorda'),
  ('LA', 'Asia/Vientiane'),
  ('LB', 'Asia/Beirut'),
  ('LC', 'America/St_Lucia'),
  ('LI', 'Europe/Vaduz'),
  ('LK', 'Asia/Colombo'),
  ('LR', 'Africa/Monrovia'),
  ('LS', 'Africa/Maseru'),
  ('LT', 'Europe/Vilnius'),
  ('LU', 'Europe/Luxembourg'),
  ('LV', 'Europe/Riga'),
  ('LY', 'Africa/Tripoli'),
  ('MA', 'Africa/Casablanca'),
  ('MC', 'Europe/Monaco'),
  ('MD', 'Europe/Chisinau Europe/Tiraspol'),
  ('ME', 'Europe/Podgorica'),
  ('MF', 'America/Marigot'),
  ('MG', 'Indian/Antananarivo'),
  ('MH', 'Pacific/Kwajalein Pacific/Majuro'),
  ('MK', 'Europe/Skopje'),
  ('ML', 'Africa/Bamako Africa/Timbuktu'),
  ('MM', 'Asia/Rangoon Asia/Yangon'),
  ('MN', 'Asia/Choibalsan Asia/Hovd Asia/Ulaanbaatar Asia/Ulan_Bator'),
  ('MO', 'Asia/Macao Asia/Macau'),
  ('MP', 'Pacific/Saipan'),
  ('MQ', 'America/Martinique'),
  ('MR', 'Africa/Nouakchott'),
  ('MS', 'America/Montserrat'),
  ('MT', 'Europe/Malta'),
  ('MU', 'Indian/Mauritius'),
  ('MV', 'Indian/Maldives'),
  ('MW', 'Africa/Blantyre'),
  ('MX', 'America/Bahia_Banderas America/Cancun America/Chihuahua America/Ciudad_Juarez America/Ensenada America/Hermosillo America/Matamoros America/Mazatlan America/Merida America/Mexico_City America/Monterrey America/Ojinaga America/Santa_Isabel America/Tijuana Mexico/BajaNorte Mexico/BajaSur Mexico/General'),
  ('MY', 'Asia/Kuala_Lumpur Asia/Kuching'),
  ('MZ', 'Africa/Maputo'),
  ('NA', 'Africa/Windhoek'),
  ('NC', 'Pacific/Noumea'),
  ('NE', 'Africa/Niamey'),
  ('NF', 'Pacific/Norfolk'),
  ('NG', 'Africa/Lagos'),
  ('NI', 'America/Managua'),
  ('NL', 'Europe/Amsterdam'),
  ('NO', 'Atlantic/Jan_Mayen Europe/Oslo'),
  ('NP', 'Asia/Kathmandu Asia/Katmandu'),
  ('NR', 'Pacific/Nauru'),
  ('NU', 'Pacific/Niue'),
  ('NZ', 'Pacific/Auckland Pacific/Chatham'),
  ('OM', 'Asia/Muscat'),
  ('PA', 'America/Panama'),
  ('PE', 'America/Lima'),
  ('PF', 'Pacific/Gambier Pacific/Marquesas Pacific/Tahiti'),
  ('PG', 'Pacific/Bougainville Pacific/Port_Moresby'),
  ('PH', 'Asia/Manila'),
  ('PK', 'Asia/Karachi'),
  ('PL', 'Europe/Warsaw'),
  ('PM', 'America/Miquelon'),
  ('PN', 'Pacific/Pitcairn'),
  ('PR', 'America/Puerto_Rico'),
  ('PS', 'Asia/Gaza Asia/Hebron'),
  ('PT', 'Atlantic/Azores Atlantic/Madeira Europe/Lisbon'),
  ('PW', 'Pacific/Palau'),
  ('PY', 'America/Asuncion'),
  ('QA', 'Asia/Qatar'),
  ('RE', 'Indian/Reunion'),
  ('RO', 'Europe/Bucharest'),
  ('RS', 'Europe/Belgrade'),
  ('RU', 'Asia/Anadyr Asia/Barnaul Asia/Chita Asia/Irkutsk Asia/Kamchatka Asia/Khandyga Asia/Krasnoyarsk Asia/Magadan Asia/Novokuznetsk Asia/Novosibirsk Asia/Omsk Asia/Sakhalin Asia/Srednekolymsk Asia/Tomsk Asia/Ust-Nera Asia/Vladivostok Asia/Yakutsk Asia/Yekaterinburg Europe/Astrakhan Europe/Kaliningrad Europe/Kirov Europe/Moscow Europe/Samara Europe/Saratov Europe/Ulyanovsk Europe/Volgograd'),
  ('RW', 'Africa/Kigali'),
  ('SA', 'Asia/Riyadh'),
  ('SB', 'Pacific/Guadalcanal'),
  ('SC', 'Indian/Mahe'),
  ('SD', 'Africa/Khartoum'),
  ('SE', 'Europe/Stockholm'),
  ('SG', 'Asia/Singapore'),
  ('SH', 'Atlantic/St_Helena'),
  ('SI', 'Europe/Ljubljana'),
  ('SJ', 'Arctic/Longyearbyen'),
  ('SK', 'Europe/Bratislava'),
  ('SL', 'Africa/Freetown'),
  ('SM', 'Europe/San_Marino'),
  ('SN', 'Africa/Dakar'),
  ('SO', 'Africa/Mogadishu'),
  ('SR', 'America/Paramaribo'),
  ('SS', 'Africa/Juba'),
  ('ST', 'Africa/Sao_Tome'),
  ('SV', 'America/El_Salvador'),
  ('SX', 'America/Lower_Princes'),
  ('SY', 'Asia/Damascus'),
  ('SZ', 'Africa/Mbabane'),
  ('TC', 'America/Grand_Turk'),
  ('TD', 'Africa/Ndjamena'),
  ('TF', 'Indian/Kerguelen'),
  ('TG', 'Africa/Lome'),
  ('TH', 'Asia/Bangkok'),
  ('TJ', 'Asia/Dushanbe'),
  ('TK', 'Pacific/Fakaofo'),
  ('TL', 'Asia/Dili'),
  ('TM', 'Asia/Ashgabat Asia/Ashkhabad'),
  ('TN', 'Africa/Tunis'),
  ('TO', 'Pacific/Tongatapu'),
  ('TR', 'Asia/Istanbul Europe/Istanbul'),
  ('TT', 'America/Port_of_Spain'),
  ('TV', 'Pacific/Funafuti'),
  ('TW', 'Asia/Taipei'),
  ('TZ', 'Africa/Dar_es_Salaam'),
  ('UA', 'Europe/Kiev Europe/Kyiv Europe/Simferopol Europe/Uzhgorod Europe/Zaporozhye'),
  ('UG', 'Africa/Kampala'),
  ('UM', 'Pacific/Midway Pacific/Wake'),
  ('US', 'America/Adak America/Anchorage America/Atka America/Boise America/Chicago America/Denver America/Detroit America/Fort_Wayne America/Indiana/Indianapolis America/Indiana/Knox America/Indiana/Marengo America/Indiana/Petersburg America/Indiana/Tell_City America/Indiana/Vevay America/Indiana/Vincennes America/Indiana/Winamac America/Indianapolis America/Juneau America/Kentucky/Louisville America/Kentucky/Monticello America/Knox_IN America/Los_Angeles America/Louisville America/Menominee America/Metlakatla America/New_York America/Nome America/North_Dakota/Beulah America/North_Dakota/Center America/North_Dakota/New_Salem America/Phoenix America/Shiprock America/Sitka America/Yakutat Pacific/Honolulu Pacific/Johnston US/Alaska US/Aleutian US/Arizona US/Central US/East-Indiana US/Eastern US/Hawaii US/Indiana-Starke US/Michigan US/Mountain US/Pacific'),
  ('UY', 'America/Montevideo'),
  ('UZ', 'Asia/Samarkand Asia/Tashkent'),
  ('VA', 'Europe/Vatican'),
  ('VC', 'America/St_Vincent'),
  ('VE', 'America/Caracas'),
  ('VG', 'America/Tortola'),
  ('VI', 'America/St_Thomas America/Virgin'),
  ('VN', 'Asia/Ho_Chi_Minh Asia/Saigon'),
  ('VU', 'Pacific/Efate'),
  ('WF', 'Pacific/Wallis'),
  ('WS', 'Pacific/Apia'),
  ('YE', 'Asia/Aden'),
  ('YT', 'Indian/Mayotte'),
  ('ZA', 'Africa/Johannesburg'),
  ('ZM', 'Africa/Lusaka'),
  ('ZW', 'Africa/Harare')
) AS z(country, zones);

-- ─── What a match says about each player ─────────────────────────────────────
-- Kept so that rules over many matches do not replay all of them every time.
CREATE TABLE public.match_player_facts (
  match_id       uuid    NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  user_id        uuid    NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_boards integer NOT NULL DEFAULT 0,
  lost_on_board  boolean NOT NULL DEFAULT false,
  rival_country  text,
  PRIMARY KEY (match_id, user_id)
);
CREATE INDEX idx_match_player_facts_user ON public.match_player_facts (user_id);
ALTER TABLE public.match_player_facts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.match_player_facts FROM PUBLIC, anon, authenticated;

-- Replays the stored moves. `winner` is the side with three boards in line:
-- null when the match ended in any other way.
CREATE FUNCTION public._replay_match(
  p_match_id uuid,
  OUT winner text, OUT boards_x integer, OUT boards_o integer,
  OUT blocked_x integer, OUT blocked_o integer, OUT quick_x boolean, OUT quick_o boolean
)
LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE
  mv        record;
  v_cells   text[] := array_fill(NULL::text, ARRAY[81]);
  v_boards  text[] := array_fill(NULL::text, ARRAY[9]);
  v_blocked text[] := '{}';
  v_board   text[];
  v_sb      integer;
  v_cell    integer;
  v_quick   text[] := '{}';
BEGIN
  FOR mv IN
    SELECT player, macro_row * 3 + macro_col AS sb, micro_row * 3 + micro_col AS cell
    FROM public.match_moves WHERE match_id = p_match_id ORDER BY move_number
  LOOP
    v_sb := mv.sb; v_cell := mv.cell + 1;
    CONTINUE WHEN v_boards[v_sb + 1] IS NOT NULL OR v_cells[v_sb * 9 + v_cell] IS NOT NULL;
    v_board := v_cells[v_sb * 9 + 1 : v_sb * 9 + 9];
    -- The rival would have taken the board by playing here.
    v_board[v_cell] := CASE mv.player WHEN 'x' THEN 'o' ELSE 'x' END;
    IF public._ttt_line_winner(v_board) IS NOT NULL THEN
      v_blocked := v_blocked || (mv.player || v_sb);
    END IF;
    v_board[v_cell] := mv.player;
    v_cells[v_sb * 9 + v_cell] := mv.player;
    v_boards[v_sb + 1] := public._ttt_line_winner(v_board);
    IF v_boards[v_sb + 1] IS NOT NULL AND cardinality(array_positions(v_board, mv.player)) = 3 THEN
      v_quick := v_quick || mv.player::text;
    END IF;
  END LOOP;
  winner    := public._ttt_line_winner(v_boards);
  boards_x  := cardinality(array_positions(v_boards, 'x'));
  boards_o  := cardinality(array_positions(v_boards, 'o'));
  blocked_x := (SELECT count(DISTINCT b) FROM unnest(v_blocked) b WHERE b LIKE 'x%');
  blocked_o := (SELECT count(DISTINCT b) FROM unnest(v_blocked) b WHERE b LIKE 'o%');
  quick_x   := 'x' = ANY (v_quick);
  quick_o   := 'o' = ANY (v_quick);
END;
$$;

CREATE FUNCTION public._player_country(p_user_id uuid)
RETURNS text LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT COALESCE(c.country_code, upper(p.country_code))
  FROM public.profiles p
  LEFT JOIN public.player_timezones z ON z.user_id = p.id
  LEFT JOIN public.timezone_countries c ON c.timezone = z.timezone
  WHERE p.id = p_user_id
$$;

-- ─── The rules ───────────────────────────────────────────────────────────────
-- Counts matches up to this one, so old matches give the dates they would have had.
CREATE FUNCTION public._award_player(p_match_id uuid, p_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m         public.matches;
  g         record;
  v_side    text;
  v_won     boolean;
  v_rival   uuid;
  v_name    text;
  v_boards  integer;   -- boards the rival took
  v_quick   boolean;
  v_total   integer;
  v_wins    integer;
  v_streak  integer;
  v_rating  integer;
  v_hour    integer;
  v_earned  text[] := '{}';
BEGIN
  SELECT * INTO m FROM public.matches WHERE id = p_match_id;
  IF NOT FOUND OR m.mode = 'local' OR m.result NOT IN ('x_wins', 'o_wins', 'draw')
     OR m.player_x_id IS NOT DISTINCT FROM m.player_o_id
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id AND NOT is_guest) THEN
    RETURN;
  END IF;

  v_side  := CASE WHEN m.player_x_id = p_user_id THEN 'x' ELSE 'o' END;
  v_won   := m.result = v_side || '_wins';
  v_rival := CASE v_side WHEN 'x' THEN m.player_o_id ELSE m.player_x_id END;
  v_name  := CASE v_side WHEN 'x' THEN m.player_o_name ELSE m.player_x_name END;
  SELECT * INTO g FROM public._replay_match(p_match_id);
  v_boards := CASE v_side WHEN 'x' THEN g.boards_o ELSE g.boards_x END;
  v_quick  := CASE v_side WHEN 'x' THEN g.quick_x ELSE g.quick_o END;

  INSERT INTO public.match_player_facts AS f (match_id, user_id, blocked_boards, lost_on_board, rival_country)
  VALUES (
    p_match_id, p_user_id,
    CASE v_side WHEN 'x' THEN g.blocked_x ELSE g.blocked_o END,
    g.winner IS NOT NULL AND g.winner <> v_side AND NOT v_won,
    CASE WHEN m.mode = 'online' THEN public._player_country(v_rival) END
  )
  ON CONFLICT (match_id, user_id) DO UPDATE SET
    blocked_boards = EXCLUDED.blocked_boards, lost_on_board = EXCLUDED.lost_on_board,
    rival_country  = COALESCE(f.rival_country, EXCLUDED.rival_country);

  WITH played AS (
    SELECT o.ended_at, o.created_at, o.id,
      CASE WHEN o.result = 'draw' THEN 'draw'
           WHEN (o.result = 'x_wins') = (o.player_x_id IS NOT DISTINCT FROM p_user_id) THEN 'win' ELSE 'loss' END AS outcome
    FROM public.matches o
    WHERE p_user_id IN (o.player_x_id, o.player_o_id)
      AND o.mode <> 'local' AND o.result IN ('x_wins', 'o_wins', 'draw')
      AND (o.ended_at, o.created_at, o.id) <= (m.ended_at, m.created_at, m.id)
  ), last_loss AS (
    SELECT ended_at, created_at, id FROM played WHERE outcome = 'loss' ORDER BY ended_at DESC, created_at DESC, id DESC LIMIT 1
  )
  SELECT count(*), count(*) FILTER (WHERE outcome = 'win'),
    count(*) FILTER (WHERE outcome = 'win' AND NOT EXISTS (
      SELECT 1 FROM last_loss l WHERE (played.ended_at, played.created_at, played.id) < (l.ended_at, l.created_at, l.id)))
  INTO v_total, v_wins, v_streak FROM played;

  IF v_wins >= 1     THEN v_earned := v_earned || 'first_blood'::text; END IF;
  IF v_total >= 100  THEN v_earned := v_earned || 'centurion'::text;   END IF;
  IF v_streak >= 5   THEN v_earned := v_earned || 'on_fire'::text;     END IF;
  IF v_streak >= 10  THEN v_earned := v_earned || 'undefeated'::text;  END IF;
  IF v_quick         THEN v_earned := v_earned || 'showtime'::text;    END IF;
  IF v_won AND g.winner = v_side THEN
    IF m.total_moves < 30 THEN v_earned := v_earned || 'speedster'::text; END IF;
    IF v_boards = 0       THEN v_earned := v_earned || 'precision'::text; END IF;
  END IF;
  -- Older versions stored the level in the player's language.
  IF v_won AND m.mode = 'ai' AND v_name ~ '^Strategist \((Hard|Difícil)\)$' THEN
    v_earned := v_earned || 'terminator'::text;
  END IF;

  SELECT EXTRACT(HOUR FROM m.started_at AT TIME ZONE z.timezone) INTO v_hour
  FROM public.player_timezones z WHERE z.user_id = p_user_id;
  IF v_hour BETWEEN 4 AND 6 THEN v_earned := v_earned || 'early_bird'::text; END IF;

  IF (SELECT sum(blocked_boards) >= 20 FROM public.match_player_facts WHERE user_id = p_user_id) THEN
    v_earned := v_earned || 'defender'::text;
  END IF;
  IF (SELECT count(*) >= 5 FROM public.match_player_facts WHERE user_id = p_user_id AND lost_on_board) THEN
    v_earned := v_earned || 'good_loser'::text;
  END IF;
  IF (SELECT count(DISTINCT rival_country) >= 10 FROM public.match_player_facts WHERE user_id = p_user_id) THEN
    v_earned := v_earned || 'traveler'::text;
  END IF;

  -- The rating is the one of today, so it only says something about the latest match.
  IF NOT EXISTS (
    SELECT 1 FROM public.matches o
    WHERE p_user_id IN (o.player_x_id, o.player_o_id) AND o.mode = 'online'
      AND (o.ended_at, o.created_at, o.id) > (m.ended_at, m.created_at, m.id)
  ) THEN
    SELECT rating INTO v_rating FROM public.profiles WHERE id = p_user_id;
    IF v_rating >= 2000 THEN v_earned := v_earned || 'grandmaster'::text; END IF;
    IF (SELECT count(*) >= 10 FROM public.matches o
         WHERE p_user_id IN (o.player_x_id, o.player_o_id) AND o.is_rated
           AND public._match_is_rated(o.mode, o.player_x_id, o.player_o_id))
       AND (SELECT count(*) < 100 FROM public.profiles WHERE rating > v_rating AND NOT is_guest) THEN
      v_earned := v_earned || 'diamond'::text;
    END IF;
  END IF;

  INSERT INTO public.user_achievements (user_id, achievement_id, unlocked_at)
  SELECT p_user_id, a.id, m.ended_at FROM public.achievements a WHERE a.id = ANY (v_earned)
  ON CONFLICT DO NOTHING;
END;
$$;

CREATE FUNCTION public._award_match(p_match_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid;
BEGIN
  -- In id order, like the rating trigger, so that two matches cannot block each other.
  FOR v_user IN
    SELECT u FROM public.matches m, unnest(ARRAY[m.player_x_id, m.player_o_id]) u
    WHERE m.id = p_match_id AND u IS NOT NULL ORDER BY u
  LOOP
    PERFORM public._award_player(p_match_id, v_user);
  END LOOP;
EXCEPTION WHEN OTHERS THEN
  -- An achievement is never worth losing the match.
  RAISE WARNING 'achievements of match % were not awarded: %', p_match_id, SQLERRM;
END;
$$;

REVOKE EXECUTE ON FUNCTION public._replay_match(uuid), public._player_country(uuid), public._award_player(uuid, uuid), public._award_match(uuid)
  FROM PUBLIC, anon, authenticated;

-- ─── When ────────────────────────────────────────────────────────────────────
CREATE FUNCTION public.handle_match_achievements()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._award_match(NEW.id);
  RETURN NULL;
END;
$$;
-- Triggers run in name order: after trg_on_match_completed, which updates the rating.
CREATE TRIGGER trg_on_match_completed_achievements
  AFTER INSERT ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.handle_match_achievements();

CREATE FUNCTION public.handle_match_moves_achievements()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_match uuid;
BEGIN
  FOR v_match IN SELECT DISTINCT match_id FROM inserted_moves LOOP
    PERFORM public._award_match(v_match);
  END LOOP;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_match_moves_achievements
  AFTER INSERT ON public.match_moves
  REFERENCING NEW TABLE AS inserted_moves
  FOR EACH STATEMENT EXECUTE FUNCTION public.handle_match_moves_achievements();
REVOKE EXECUTE ON FUNCTION public.handle_match_achievements(), public.handle_match_moves_achievements() FROM PUBLIC, anon, authenticated;

-- Nobody awards their own.
DROP POLICY IF EXISTS "user_achievements_insert_own" ON public.user_achievements;

-- Moves decide achievements now: only those of a match the player stored. The
-- server writes those of matches between two accounts itself.
DROP POLICY IF EXISTS "match_moves_insert_authenticated" ON public.match_moves;
CREATE POLICY "match_moves_insert_own"
  ON public.match_moves FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.matches m
    WHERE m.id = match_id AND auth.uid() IN (m.player_x_id, m.player_o_id)
      AND NOT (m.mode = 'online' AND m.player_x_id IS NOT NULL AND m.player_o_id IS NOT NULL)
  ));

UPDATE public.achievements a SET description = d.description
FROM (VALUES
  ('speedster',  'Gana en el tablero en menos de 30 movimientos'),
  ('good_loser', 'Pierde 5 partidas en el tablero, sin rendirte'),
  ('early_bird', 'Juega entre las 4:00 y las 7:00 de la mañana'),
  ('diamond',    'Llega al Top 100 con 10 partidas clasificadas'),
  ('terminator', 'Vence a Strategist, el bot más difícil')
) AS d(id, description) WHERE a.id = d.id;

-- ─── Matches already played ──────────────────────────────────────────────────
DO $$
DECLARE
  v_match uuid;
BEGIN
  FOR v_match IN SELECT id FROM public.matches ORDER BY ended_at, created_at, id LOOP
    PERFORM public._award_match(v_match);
  END LOOP;
END;
$$;
