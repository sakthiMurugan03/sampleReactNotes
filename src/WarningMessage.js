import React, { useState } from 'react';

const WarningMessage = () => {
  const [showWarning, setShowWarning] = useState(false);

  const handleClick = () => {
    setShowWarning(true);
  };

  return (
    <div className="p-4 max-w-md mx-auto mt-10 text-center">
      <button
        onClick={handleClick}
        className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded"
      >
        Show Warning
      </button>

      {showWarning && (
        <div className="mt-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded">
          ⚠️ Warning: Something went wrong!
        </div>
      )}
    </div>
  );
};

export default WarningMessage;
