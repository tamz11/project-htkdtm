import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { HotelDataProvider } from './data/HotelDataProvider.jsx';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <HotelDataProvider>
        <App />
      </HotelDataProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
