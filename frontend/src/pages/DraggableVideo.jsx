import React from 'react';
import Draggable from 'react-draggable';

function DraggableVideo({ stream, isLocal }) {
  const videoRef = React.useRef(null);

  React.useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <Draggable bounds="parent">
      <video
        ref={videoRef}
        autoPlay
        muted={isLocal} // Only mute the local video
        style={{
          width: '250px',
          height: '180px',
          cursor: 'move',
          borderRadius: '8px',
          border: '2px solid #ccc',
          boxShadow: '0 4px 8px rgba(0,0,0,0.2)',
        }}
      ></video>
    </Draggable>
  );
}

export default DraggableVideo;
