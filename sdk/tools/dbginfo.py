#!/usr/bin/env python3
"""Debug information for the simulator's debugger: labels, source lines and source text of a program.

usage: dbginfo.py game.elf game.mnc game.dbg [program.o ...]     (run by build.py, in the project folder)

game.dbg is a JSON file, loaded in the simulator together with game.mnc (nothing is added to the ROM):
    format   1
    crc      CRC-32 of the ROM it describes
    symbols  [address, name, size, kind, own]    kind "f" code, "d" data; own 1: made by the program itself
    files    [{name, text}]                      sources of the program (the project folder only)
    ranges   [first, end]                        code of the program (the rest comes from the SDK)
    lines    [address, file, line]               file -1: no source line
The objects given are those of the program: their symbols are "own". The lines come from DWARF
(.debug_line, versions 2 to 5), which only the files of the program have (compiled with -g).
"""
import json, os, struct, sys, zlib


class Elf:
    def __init__(self, path):
        d = self.data = open(path, 'rb').read()
        assert d[:6] == b'\x7fELF\x01\x01', path + ': not a 32-bit little-endian ELF file'
        shoff, = struct.unpack_from('<I', d, 0x20)
        entsize, count, names = struct.unpack_from('<HHH', d, 0x2E)
        self.sections = [struct.unpack_from('<10I', d, shoff + i * entsize) for i in range(count)]
        table = self.sections[names]
        self.names = [self.string(table[4] + s[0]) for s in self.sections]

    def string(self, at):
        return self.data[at:self.data.index(b'\0', at)].decode('utf-8', 'replace')

    def section(self, name):
        if name not in self.names: return b''
        s = self.sections[self.names.index(name)]
        assert not s[2] & 0x800, name + ' is compressed'
        return self.data[s[4]:s[4] + s[5]]

    def symbols(self):
        """(address, name, size, section index) of the labels: no constants, sections or file names"""
        for s in self.sections:
            if s[1] != 2: continue                                      # SHT_SYMTAB
            strings = self.sections[s[6]][4]
            for at in range(s[4], s[4] + s[5], 16):
                name, value, size, info, _, shndx = struct.unpack_from('<IIIBBH', self.data, at)
                if not name or info & 15 > 2 or not 0 < shndx < 0xFF00: continue
                n = self.string(strings + name)
                if not n.startswith(('$', '.L')): yield value, n, size, shndx


class Reader:
    def __init__(self, data, at=0): self.d, self.at = data, at
    def u(self, n):
        v = int.from_bytes(self.d[self.at:self.at + n], 'little'); self.at += n; return v
    def uleb(self):
        v = shift = 0
        while True:
            b = self.u(1); v |= (b & 127) << shift; shift += 7
            if b < 128: return v
    def sleb(self):
        v = shift = 0
        while True:
            b = self.u(1); v |= (b & 127) << shift; shift += 7
            if b < 128: return v - (1 << shift) if b & 64 else v
    def cstr(self):
        end = self.d.index(b'\0', self.at); s = self.d[self.at:end]; self.at = end + 1
        return s.decode('utf-8', 'replace')


def line_table(elf):
    """rows (address, path, line), path None at the end of a sequence"""
    debug_line = elf.section('.debug_line')
    r, rows = Reader(debug_line), []
    def text(section, at): return Reader(elf.section(section), at).cstr()
    while r.at < len(debug_line):
        end = r.u(4); end += r.at                                       # 32-bit DWARF
        version = r.u(2)
        if version >= 5: r.at += 2                                      # address and segment sizes
        header = r.u(4); program = r.at + header
        min_inst = r.u(1)
        if version >= 4: r.at += 1
        r.at += 1                                                       # default_is_stmt
        line_base = r.u(1); line_base -= 256 if line_base > 127 else 0
        line_range, opcode_base = r.u(1), r.u(1)
        lengths = [r.u(1) for _ in range(opcode_base - 1)]
        def entries():
            forms = [(r.uleb(), r.uleb()) for _ in range(r.u(1))]
            out = []
            for _ in range(r.uleb()):
                e = {}
                for kind, form in forms:
                    if form == 0x08: v = r.cstr()
                    elif form == 0x1f: v = text('.debug_line_str', r.u(4))
                    elif form == 0x0e: v = text('.debug_str', r.u(4))
                    elif form == 0x0b: v = r.u(1)
                    elif form == 0x05: v = r.u(2)
                    elif form == 0x0f: v = r.uleb()
                    elif form == 0x1e: v = r.u(16)                      # MD5
                    else: raise ValueError('DWARF form 0x%x' % form)
                    e[kind] = v
                out.append((e.get(1, ''), e.get(2, 0)))
            return out
        if version >= 5:
            dirs = [d for d, _ in entries()]; files = entries()
        else:
            dirs, files = [''], [('', 0)]
            while (s := r.cstr()): dirs.append(s)
            while (s := r.cstr()): files.append((s, r.uleb())); r.uleb(); r.uleb()
        def path(k):
            if k >= len(files): return ''
            name, d = files[k]
            p = os.path.join(dirs[d] if d < len(dirs) else '', name)
            return p if os.path.isabs(p) or not dirs[0] else os.path.join(dirs[0], p)
        r.at = program
        address, file, line = 0, 1, 1
        while r.at < end:
            op = r.u(1)
            if op >= opcode_base:
                op -= opcode_base
                address += op // line_range * min_inst; line += line_base + op % line_range
                rows.append((address, path(file), line))
            elif op == 0:
                size = r.uleb(); following = r.at + size; sub = r.u(1)
                if sub == 1: rows.append((address, None, 0)); address, file, line = 0, 1, 1
                elif sub == 2: address = r.u(size - 1)
                r.at = following
            elif op == 1: rows.append((address, path(file), line))
            elif op == 2: address += r.uleb() * min_inst
            elif op == 3: line += r.sleb()
            elif op == 4: file = r.uleb()
            elif op == 8: address += (255 - opcode_base) // line_range * min_inst
            elif op == 9: address += r.u(2)
            else:
                for _ in range(lengths[op - 1]): r.uleb()
        r.at = end
    return rows


def main(elf_path, rom_path, out_path, objects):
    elf = Elf(elf_path)
    own = {(name, bool(o.sections[k][2] & 4)) for o in map(Elf, objects) for _, name, _, k in o.symbols()}
    symbols = []
    for address, name, size, k in sorted(elf.symbols()):
        code = bool(elf.sections[k][2] & 4)                             # SHF_EXECINSTR
        symbols.append([address, name, size, 'f' if code else 'd', int((name, code) in own)])

    here = os.path.realpath('.')
    files, index, lines, ranges, start = [], {}, [], [], None
    def file_index(path):
        full = os.path.realpath(path)
        if full not in index:
            inside = full.startswith(here + os.sep) and not full.startswith(os.path.join(here, 'build') + os.sep)
            index[full] = len(files) if inside and os.path.isfile(full) else -1
            if index[full] >= 0:
                files.append({'name': os.path.relpath(full, here).replace(os.sep, '/'),
                              'text': open(full, encoding='utf-8', errors='replace').read()})
        return index[full]
    for address, path, line in line_table(elf):
        if start is None: start = address
        if path is None:
            if address > start: ranges.append([start, address])
            start = None
            continue
        row = [address, file_index(path), line]
        if row[1] < 0 or line == 0: row = [address, -1, 0]
        if lines and lines[-1][0] == address: lines.pop()               # the last row of an address holds
        lines.append(row)
    rom = open(rom_path, 'rb').read()
    info = {'format': 1, 'crc': zlib.crc32(rom + bytes(-len(rom) % 4)), 'symbols': symbols, 'files': files,
            'ranges': sorted(ranges), 'lines': sorted(lines)}
    with open(out_path, 'w', encoding='utf-8') as f: json.dump(info, f, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:])
