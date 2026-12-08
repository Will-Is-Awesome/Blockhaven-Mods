# Mod API gaps

Things the Haven Unbound 2.0.0 mods wanted that mod API 1.3 cannot do, how each mod works around
it, and what a later API version could add.

## Ores: no deep form

- **Wanted:** an ore that takes a second form where the rock it replaces is Deepstone, as the game's
  ores do (`deep` in the game's ore table).
- **API 1.3:** an `ores` row names one block and replaces any stone of the stone family in its band.
- **Workaround (deepvein_ores):** the deep form, `deep_zinc_ore`, is a second ore row of its own,
  in the Deepstone layer (y 12 to 44), while `zinc_ore` sits in the game's copper and tin band
  (y 115 to 195). Deep zinc can also land in a basalt or marble pocket inside that layer.
- **Could add:** a `deep` field on an ore row naming the block to place in Deepstone.
