## GDScript port of src/core/sim.ts. Same integer rules, same tick order, same hash.
class_name Sim
extends RefCounted

const TILE := 1024
const HALF := 307
const UP := 1
const DOWN := 2
const LEFT := 4
const RIGHT := 8
const ECHO := 16
const CANCEL := 32
const DIRS := [[-54, -54], [0, -76], [54, -54], [76, 0], [54, 54], [0, 76], [-54, 54], [-76, 0]]

var def: Dictionary
var w: int
var h: int
var solid := PackedByteArray()
var door_at := PackedInt32Array()
var door_plates := []
var tick := 0
var won := false
var x: int
var y: int
var facing := 4
var moving := false
var prev_input := 0
var recording = null
var echoes := []
var next_id := 1
var plates := []
var doors := []

func _init(d: Dictionary) -> void:
	def = d
	h = d.grid.size()
	w = d.grid[0].length()
	solid.resize(w * h)
	door_at.resize(w * h)
	door_at.fill(-1)
	for ty in h:
		for tx in w:
			solid[ty * w + tx] = 0 if d.grid[ty][tx] == "." else 1
	var ids := {}
	for i in d.plates.size():
		ids[d.plates[i].id] = i
		plates.append(false)
	for i in d.doors.size():
		door_at[int(d.doors[i].y) * w + int(d.doors[i].x)] = i
		door_plates.append(d.doors[i].requires.map(func(id): return ids[id]))
		doors.append(false)
	x = int(d.start.x) * TILE + 512
	y = int(d.start.y) * TILE + 512

static func direction_of(i: int) -> int:
	var v := (1 if i & DOWN else 0) - (1 if i & UP else 0)
	var hz := (1 if i & RIGHT else 0) - (1 if i & LEFT else 0)
	if v < 0: return 7 if hz < 0 else (1 if hz > 0 else 0)
	if v > 0: return 5 if hz < 0 else (3 if hz > 0 else 4)
	return 6 if hz < 0 else (2 if hz > 0 else -1)

func is_solid(tx: int, ty: int) -> bool:
	if tx < 0 or ty < 0 or tx >= w or ty >= h: return true
	var i := ty * w + tx
	if solid[i]: return true
	return door_at[i] >= 0 and not doors[door_at[i]]

func _move_axis(horizontal: bool, delta: int) -> bool:
	if delta == 0: return false
	var pos := (x if horizontal else y) + delta
	var cross := y if horizontal else x
	var lead := (pos + HALF - 1 if delta > 0 else pos - HALF) >> 10
	var result := pos
	var blocked := false
	for c in range((cross - HALF) >> 10, ((cross + HALF - 1) >> 10) + 1):
		if is_solid(lead if horizontal else c, c if horizontal else lead):
			result = (lead << 10) - HALF if delta > 0 else ((lead + 1) << 10) + HALF
			blocked = true
			break
	if horizontal: x = result
	else: y = result
	return blocked

func _slide_into_opening(horizontal: bool, delta: int) -> void:
	var along := ((x if horizontal else y) >> 10) + signi(delta)
	var cross := (y if horizontal else x) >> 10
	if is_solid(along if horizontal else cross, cross if horizontal else along): return
	var offset := (cross << 10) + 512 - (y if horizontal else x)
	_move_axis(not horizontal, signi(offset) * mini(absi(offset), 54))

static func overlaps(px: int, py: int, tx: int, ty: int) -> bool:
	return px + HALF > tx * TILE and px - HALF < (tx + 1) * TILE and py + HALF > ty * TILE and py - HALF < (ty + 1) * TILE

func _commit() -> void:
	if echoes.size() >= int(def.echo.max): echoes.pop_front()
	echoes.append({id = next_id, xs = recording.xs, ys = recording.ys, cursor = -1, hold = int(def.echo.holdTicks)})
	next_id += 1
	recording = null

func step(input: int) -> void:
	if won: return
	var pressed := input & ~prev_input
	prev_input = input
	if pressed & CANCEL:
		if recording != null: recording = null
		else: echoes.pop_back()
	elif recording != null:
		if pressed & ECHO or recording.xs.size() >= int(def.echo.recordTicks): _commit()
	elif pressed & ECHO and int(def.echo.max) > 0:
		recording = {xs = [], ys = []}
	var dir := direction_of(input)
	moving = dir >= 0
	if moving:
		facing = dir
		var dx: int = DIRS[dir][0]
		var dy: int = DIRS[dir][1]
		var bx := _move_axis(true, dx)
		var by := _move_axis(false, dy)
		if bx and dy == 0: _slide_into_opening(true, dx)
		elif by and dx == 0: _slide_into_opening(false, dy)
	if recording != null:
		recording.xs.append(x)
		recording.ys.append(y)
	echoes = echoes.filter(func(e):
		if e.cursor < e.xs.size() - 1:
			e.cursor += 1
			return true
		if e.hold < 0: return true
		var alive: bool = e.hold > 0
		e.hold -= 1
		return alive)
	for i in plates.size():
		var px := int(def.plates[i].x)
		var py := int(def.plates[i].y)
		plates[i] = (x >> 10 == px and y >> 10 == py) or echoes.any(func(e): return e.xs[e.cursor] >> 10 == px and e.ys[e.cursor] >> 10 == py)
	for i in doors.size():
		var d: Dictionary = def.doors[i]
		var open: bool = door_plates[i].all(func(p): return plates[p])
		if doors[i] and not open: open = d.mode == "latch" or overlaps(x, y, int(d.x), int(d.y))
		doors[i] = open
	echoes = echoes.filter(func(e):
		for i in doors.size():
			if not doors[i] and overlaps(e.xs[e.cursor], e.ys[e.cursor], int(def.doors[i].x), int(def.doors[i].y)): return false
		return true)
	won = x >> 10 == int(def.exit.x) and y >> 10 == int(def.exit.y)
	tick += 1

func state_hash() -> int:
	var v := [tick, int(won), x, y, facing, next_id, recording.xs.size() if recording != null else 0, echoes.size()]
	for e in echoes: v.append_array([e.id, e.cursor, e.hold, e.xs[e.cursor], e.ys[e.cursor]])
	for p in plates: v.append(int(p))
	for d in doors: v.append(int(d))
	var r := 0x811c9dc5
	for n in v:
		for i in 4: r = ((r ^ ((n >> (i * 8)) & 255)) * 0x01000193) & 0xffffffff
	return r
