import { Environment, Lightformer } from '@react-three/drei'

// Soft studio light from above the camera, with a cool rim on one side and a
// warm one on the other.
export default function Lights() {
  return (
    <>
      <ambientLight intensity={0.9} color="#fff1e6" />
      <directionalLight position={[1.4, 4, 6]} intensity={1.7} color="#fff3ea" />
      <directionalLight position={[-6, 2.2, -8]} intensity={1} color="#5b8dff" />
      <directionalLight position={[6, 2.6, -8]} intensity={2.5} color="#ff9a62" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#0a0f1c']} />
        <Lightformer form="rect" intensity={3.2} color="#ffffff" position={[0, 6, 4]} scale={[7, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#ffeede" position={[4, 1, 6]} scale={[2, 4, 1]} />
        <Lightformer form="rect" intensity={3} color="#4d86ff" position={[-7, 1.5, -2]} scale={[2, 7, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#ffa070" position={[7, 1.5, -2]} scale={[2, 7, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#8fb4ff" position={[0, -5, 3]} scale={[9, 2, 1]} />
      </Environment>
    </>
  )
}
