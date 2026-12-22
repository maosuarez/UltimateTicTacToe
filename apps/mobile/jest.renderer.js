// Stands in for React Native's native renderer in tests, which draw with the test renderer.
// Animated only asks it for the native id of the view it moves.
module.exports = { findNodeHandle: () => 1 };
