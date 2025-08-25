import React from 'react';
import ReactDOM from 'react-dom';

const App = () => {
  const greeting = "Hello, welcome to my React app!";
  
  return (
    <div style={{ textAlign: 'center', marginTop: '50px' }}>
      <h1>{greeting}</h1>
    </div>
  );
};

ReactDOM.render(<App />, document.getElementById('root'));
