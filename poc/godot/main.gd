extends Node2D
## Godot PoC: same level files, rules and benchmark as the Phaser build.
const TW := 96.0
const TH := 48.0
const CYAN := Color("35e3ff")
const ORANGE := Color("ff9a3d")

var sim: Sim
var prev := Vector2.ZERO
var cam := Camera2D.new()
var world := Node2D.new()
var player: Sprite2D
var echo_sprites := []
var door_nodes := []
var plate_nodes := []
var tex := {}
var bench := 0
var crowd := []
var latched := 0
var stick_id := -1
var stick_origin := Vector2.ZERO
var stick := Vector2.ZERO
var stats := Label.new()

func iso(ux: float, uy: float) -> Vector2:
	return Vector2((ux - uy) / 1024.0 * TW / 2, (ux + uy) / 1024.0 * TH / 2)

func load_json(p: String):
	return JSON.parse_string(FileAccess.get_file_as_string(p))

func _ready() -> void:
	if OS.has_feature("web"):
		bench = int(str(JavaScriptBridge.eval("new URLSearchParams(location.search).get('bench')||0")))
	var failures := run_parity()
	if "--parity" in OS.get_cmdline_user_args():
		get_tree().quit(failures)
		return
	make_textures()
	sim = Sim.new(load_json("res://shared/poc-01.json"))
	world.y_sort_enabled = true
	add_child(world)
	build()
	cam.position_smoothing_enabled = true
	cam.position_smoothing_speed = 7.0
	add_child(cam)
	var layer := CanvasLayer.new()
	stats.position = Vector2(16, 12)
	layer.add_child(stats)
	add_child(layer)
	for i in bench:
		var s := sprite("zero")
		s.scale *= 0.5
		s.z_index = 1
		crowd.append(s)

func run_parity() -> int:
	var bad := 0
	var t0 := Time.get_ticks_usec()
	var ticks := 0
	for c in load_json("res://shared/parity.json"):
		var s := Sim.new(c.level)
		var n := 0
		var got := []
		for i in range(0, c.inputs.size(), 2):
			for k in int(c.inputs[i + 1]):
				s.step(int(c.inputs[i]))
				n += 1
				if n % 50 == 0: got.append(s.state_hash())
		got.append(s.state_hash())
		ticks += n
		var ok: bool = got.size() == c.hashes.size()
		for i in got.size():
			if got[i] != int(c.hashes[i]): ok = false
		if not ok: bad += 1
		print("PARITY %s %s final=%d" % [c.name, "OK" if ok else "MISMATCH", got[-1]])
	print("PARITY_DONE bad=%d ticks=%d us_per_tick=%.2f" % [bad, ticks, float(Time.get_ticks_usec() - t0) / ticks])
	return bad

func diamond_image(top: Color, wall_h: int, side: Color) -> ImageTexture:
	var img := Image.create_empty(96, 48 + wall_h, false, Image.FORMAT_RGBA8)
	for py in 48 + wall_h:
		for px in 96:
			var d := absf(px - 47.5) / 48 + absf(py - 23.5) / 24
			var edge := 24.0 + 24.0 * (1.0 - absf(px - 47.5) / 48)
			if d <= 1.0: img.set_pixel(px, py, top)
			elif py > 24 and py <= edge + wall_h: img.set_pixel(px, py, side if px < 48 else side.darkened(0.3))
	return ImageTexture.create_from_image(img)

func make_textures() -> void:
	tex.floor0 = diamond_image(Color("1b2742"), 0, Color.BLACK)
	tex.floor1 = diamond_image(Color("1e2b49"), 0, Color.BLACK)
	tex.wall = diamond_image(Color("4a5f8f"), 34, Color("26365c"))
	tex.door = diamond_image(Color("ffb068"), 34, Color("a1511a"))
	tex.plate = diamond_image(Color.WHITE, 0, Color.BLACK)
	var z := Image.create_empty(96, 144, false, Image.FORMAT_RGBA8)
	for py in 144:
		for px in 96:
			var head := Vector2(px - 48, py - 38).length() < 25
			var body := py > 58 and py < 132 and absf(px - 48) < 14 + (py - 58) * 0.18
			if head or body: z.set_pixel(px, py, Color("0a1020") if head and py > 34 and py < 46 and absf(px - 48) < 18 else Color("e6eefb"))
	tex.zero = ImageTexture.create_from_image(z)

func sprite(key: String) -> Sprite2D:
	var s := Sprite2D.new()
	s.texture = tex[key]
	if key == "zero":
		s.scale = Vector2(0.5, 0.5)
		s.offset = Vector2(0, -58)
	world.add_child(s)
	return s

func tile(key: String, tx: int, ty: int, z: int) -> Sprite2D:
	var s := sprite(key)
	s.position = iso(tx * 1024 + 512, ty * 1024 + 512)
	s.z_index = z
	if key in ["wall", "door"]: s.offset = Vector2(0, -17)
	return s

func build() -> void:
	for ty in sim.h:
		for tx in sim.w:
			if sim.def.grid[ty][tx] == ".": tile("floor%d" % ((tx + ty) & 1), tx, ty, -2)
			else: tile("wall", tx, ty, 0)
	tile("plate", int(sim.def.exit.x), int(sim.def.exit.y), -1).scale = Vector2(0.8, 0.8)
	for p in sim.def.plates:
		var s := tile("plate", int(p.x), int(p.y), -1)
		s.scale = Vector2(0.74, 0.74)
		plate_nodes.append(s)
	for d in sim.def.doors: door_nodes.append(tile("door", int(d.x), int(d.y), 0))
	player = sprite("zero")
	for i in 2:
		var e := sprite("zero")
		e.modulate = Color(CYAN, 0.65)
		echo_sprites.append(e)
	prev = Vector2(sim.x, sim.y)

func _input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed and not e.echo: latched |= key_bit(e.physical_keycode)
	elif e is InputEventScreenTouch:
		if e.pressed and e.position.x > get_viewport_rect().size.x / 2: latched |= Sim.ECHO
		elif e.pressed: stick_id = e.index; stick_origin = e.position
		elif e.index == stick_id: stick_id = -1; stick = Vector2.ZERO
	elif e is InputEventScreenDrag and e.index == stick_id: stick = (e.position - stick_origin) / 50.0

func key_bit(k: int) -> int:
	match k:
		KEY_W, KEY_UP: return Sim.UP
		KEY_S, KEY_DOWN: return Sim.DOWN
		KEY_A, KEY_LEFT: return Sim.LEFT
		KEY_D, KEY_RIGHT: return Sim.RIGHT
		KEY_E, KEY_SPACE: return Sim.ECHO
		KEY_Q: return Sim.CANCEL
	return 0

func sample() -> int:
	var m := latched
	latched = 0
	for k in [KEY_W, KEY_UP, KEY_S, KEY_DOWN, KEY_A, KEY_LEFT, KEY_D, KEY_RIGHT, KEY_E, KEY_SPACE, KEY_Q]:
		if Input.is_physical_key_pressed(k): m |= key_bit(k)
	if stick.length() > 0.25:
		m |= [8, 10, 2, 6, 4, 5, 1, 9][(roundi(stick.angle() / (PI / 4)) + 8) % 8]
	return m

func _physics_process(_d: float) -> void:
	if sim == null: return
	prev = Vector2(sim.x, sim.y)
	sim.step(sample())

func _process(_d: float) -> void:
	if sim == null: return
	var p := prev.lerp(Vector2(sim.x, sim.y), Engine.get_physics_interpolation_fraction())
	player.position = iso(p.x, p.y)
	cam.position = player.position
	var vs := get_viewport_rect().size
	cam.zoom = Vector2.ONE * minf(vs.x / 760, vs.y / 480)
	for i in 2:
		echo_sprites[i].visible = i < sim.echoes.size()
		if i < sim.echoes.size():
			var e = sim.echoes[i]
			echo_sprites[i].position = iso(e.xs[e.cursor], e.ys[e.cursor])
	for i in plate_nodes.size(): plate_nodes[i].modulate = CYAN if sim.plates[i] else Color("1c5470")
	for i in door_nodes.size(): door_nodes[i].visible = not sim.doors[i]
	for i in crowd.size():
		var a := i * 2.399 + sim.tick * 0.01
		var r := 20.0 + (i % 100) * 3
		crowd[i].position = player.position + Vector2(cos(a) * r, sin(a) * r * 0.5)
	stats.text = "REC" if sim.recording != null else ("CLEARED" if sim.won else "")
	if OS.has_feature("web"):
		JavaScriptBridge.eval("window.__GD={tick:%d,x:%d,y:%d,won:%s,echoes:%d,hash:%d};(window.__GDF??=[]).push(performance.now())" % [sim.tick, sim.x, sim.y, str(sim.won), sim.echoes.size(), sim.state_hash()])
