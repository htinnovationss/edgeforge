'use client';

import React, { useState, useEffect } from 'react';

type Language = 'en' | 'es';
type Page = 'qr' | 'product' | 'checkout' | 'confirmation';

const translations: Record<Language, Record<string, string>> = {
  en: {
    'Laser Engraved Walnut Plaque': 'Laser Engraved Walnut Plaque',
    'Scan to checkout': 'Scan to checkout',
    'Qty: 1': 'Qty: 1',
    'Qty: 2': 'Qty: 2',
    'Qty: 3': 'Qty: 3',
    'Qty: 4': 'Qty: 4',
    'Qty: 5': 'Qty: 5',
    'Qty: 6': 'Qty: 6',
    'Qty: 7': 'Qty: 7',
    'Qty: 8': 'Qty: 8',
    'Qty: 9': 'Qty: 9',
    'Qty: 10': 'Qty: 10',
    'QUANTITY': 'QUANTITY',
    'PAYMENT METHOD': 'PAYMENT METHOD',
    'Fast, secure payment': 'Fast, secure payment',
    'Quick checkout': 'Quick checkout',
    'Order Summary': 'Order Summary',
    'Shipping Address': 'Shipping Address',
    'Full Name': 'Full Name',
    'Email': 'Email',
    'Address': 'Address',
    'City': 'City',
    'ZIP': 'ZIP',
    'Pay $49.99': 'Pay $49.99',
    '← Back': '← Back',
    'Processing Payment': 'Processing Payment',
    'Please wait...': 'Please wait...',
    'Order confirmed! Your purchase was successful.': 'Order confirmed! Your purchase was successful.',
    'Thank You!': 'Thank You!',
    'Order Number:': 'Order Number:',
    'Amount:': 'Amount:',
    'Payment Method:': 'Payment Method:',
    'A confirmation has been sent to your email. Your order will be ready soon.': 'A confirmation has been sent to your email. Your order will be ready soon.',
    'Start Over': 'Start Over',
  },
  es: {
    'Laser Engraved Walnut Plaque': 'Placa de Nogal Grabada',
    'Scan to checkout': 'Escanea para comprar',
    'Qty: 1': 'Cantidad: 1',
    'Qty: 2': 'Cantidad: 2',
    'Qty: 3': 'Cantidad: 3',
    'Qty: 4': 'Cantidad: 4',
    'Qty: 5': 'Cantidad: 5',
    'Qty: 6': 'Cantidad: 6',
    'Qty: 7': 'Cantidad: 7',
    'Qty: 8': 'Cantidad: 8',
    'Qty: 9': 'Cantidad: 9',
    'Qty: 10': 'Cantidad: 10',
    'QUANTITY': 'CANTIDAD',
    'PAYMENT METHOD': 'MÉTODO DE PAGO',
    'Fast, secure payment': 'Pago rápido y seguro',
    'Quick checkout': 'Checkout rápido',
    'Order Summary': 'Resumen del Pedido',
    'Shipping Address': 'Dirección de Envío',
    'Full Name': 'Nombre Completo',
    'Email': 'Correo Electrónico',
    'Address': 'Dirección',
    'City': 'Ciudad',
    'ZIP': 'CP',
    'Pay $49.99': 'Pagar $49.99',
    '← Back': '← Atrás',
    'Processing Payment': 'Procesando Pago',
    'Please wait...': 'Por favor espere...',
    'Order confirmed! Your purchase was successful.': '¡Pedido confirmado! Su compra fue exitosa.',
    'Thank You!': '¡Gracias!',
    'Order Number:': 'Número de Pedido:',
    'Amount:': 'Monto:',
    'Payment Method:': 'Método:',
    'A confirmation has been sent to your email. Your order will be ready soon.': 'Se ha enviado una confirmación a tu correo. Tu pedido estará listo pronto.',
    'Start Over': 'Comenzar de Nuevo',
  },
};

const t = (key: string, lang: Language): string => translations[lang][key] || key;

export default function Checkout() {
  const [currentPage, setCurrentPage] = useState<Page>('qr');
  const [quantity, setQuantity] = useState(1);
  const [language, setLanguage] = useState<Language>('en');
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderNumber, setOrderNumber] = useState<string>('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'apple' | 'google' | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('language') as Language;
    if (saved) setLanguage(saved);
  }, []);

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    localStorage.setItem('language', lang);
  };

  const goToProduct = () => setCurrentPage('product');
  const goToCheckout = () => setCurrentPage('checkout');
  const goToConfirmation = () => setCurrentPage('confirmation');
  const restartDemo = () => {
    setCurrentPage('qr');
    setQuantity(1);
    setSelectedPaymentMethod(null);
  };

  const handlePayNow = async () => {
    setIsProcessing(true);
    await new Promise(resolve => setTimeout(resolve, 3500));
    setOrderNumber(`#${Math.floor(100000 + Math.random() * 900000)}`);
    setIsProcessing(false);
    goToConfirmation();
  };

  const total = (49.99 * quantity).toFixed(2);

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-0">
      {/* Phone Frame */}
      <div className="relative w-96 h-[812px] bg-black rounded-[50px] shadow-2xl overflow-hidden" style={{ padding: '12px' }}>
        {/* Phone notch */}
        <div className="absolute top-0 left-0 right-0 h-6 bg-black z-10 rounded-b-3xl"></div>

        {/* Screen content */}
        <div className="w-full h-full bg-white overflow-hidden flex flex-col rounded-[38px]">
          {/* Processing Overlay */}
          {isProcessing && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="flex flex-col items-center gap-4">
                <div className="w-16 h-16 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                <div className="text-white text-center">
                  <h2 className="font-semibold">{t('Processing Payment', language)}</h2>
                  <p className="text-sm text-white/70">{t('Please wait...', language)}</p>
                </div>
              </div>
            </div>
          )}

          {/* QR Page */}
          {currentPage === 'qr' && (
            <div className="flex flex-col items-center justify-center flex-1 p-5">
              <div className="bg-[#f4e8d8] border-4 border-[#d4b896] rounded-2xl p-7 max-w-72 text-center shadow-lg">
                <h2 className="text-xl font-semibold mb-2">{t('Laser Engraved Walnut Plaque', language)}</h2>
                <div className="text-5xl font-bold mb-6 text-[#16735b]">$49.99</div>
                <div className="bg-white p-5 rounded-xl flex flex-col items-center gap-3">
                  <div className="w-40 h-40 bg-gray-100 rounded-lg flex items-center justify-center">
                    <svg viewBox="0 0 200 200" className="w-36 h-36">
                      <rect fill="white" width="200" height="200" />
                      <rect fill="black" x="20" y="20" width="160" height="160" opacity="0.1" />
                      <text x="100" y="105" textAnchor="middle" fontSize="14" fill="black" opacity="0.5">
                        QR Code
                      </text>
                    </svg>
                  </div>
                  <small className="text-gray-600 text-sm font-medium">{t('Scan to checkout', language)}</small>
                </div>
              </div>
              <button
                onClick={goToProduct}
                className="mt-12 px-6 py-2 bg-[#16735b] text-white rounded-lg font-medium text-sm hover:bg-[#0d5847]"
              >
                Continue to Product
              </button>
            </div>
          )}

          {/* Product Page */}
          {currentPage === 'product' && (
            <div className="flex flex-col flex-1 overflow-y-auto">
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-200">
                <div className="font-semibold text-lg text-[#16735b]">EdgeForge</div>
                <div className="flex gap-0 border border-gray-300 rounded-lg">
                  <button
                    onClick={() => handleLanguageChange('en')}
                    className={`px-2.5 py-1 text-xs font-semibold ${language === 'en' ? 'bg-[#16735b] text-white' : 'bg-transparent text-gray-700'}`}
                  >
                    EN
                  </button>
                  <button
                    onClick={() => handleLanguageChange('es')}
                    className={`px-2.5 py-1 text-xs font-semibold ${language === 'es' ? 'bg-[#16735b] text-white' : 'bg-transparent text-gray-700'}`}
                  >
                    ES
                  </button>
                </div>
              </div>

              {/* Product Image */}
              <div className="w-full bg-gray-100 p-4 flex justify-center">
                <img
                  src="demo-product.png"
                  alt="Product"
                  className="w-full max-w-xs h-auto rounded-lg"
                />
              </div>

              {/* Product Details */}
              <div className="flex-1 overflow-y-auto p-4">
                <h1 className="text-2xl font-semibold mb-2">{t('Laser Engraved Walnut Plaque', language)}</h1>
                <div className="text-4xl font-bold text-[#16735b] mb-4">$49.99</div>
                <p className="text-gray-600 text-sm mb-6">
                  Beautiful hand-crafted walnut plaque with professional laser engraving. Perfect for commemorating special moments.
                </p>

                {/* Quantity */}
                <div className="mb-6">
                  <label className="text-xs font-semibold text-gray-600 uppercase mb-3 block">
                    {t('QUANTITY', language)}
                  </label>
                  <div className="flex items-center gap-3 bg-[#fafaf8] p-2 w-fit rounded-lg">
                    <button
                      onClick={() => quantity > 1 && setQuantity(quantity - 1)}
                      className="w-8 h-8 border border-gray-300 bg-white rounded text-lg font-bold hover:bg-gray-100"
                    >
                      −
                    </button>
                    <span className="min-w-10 text-center font-semibold">{quantity}</span>
                    <button
                      onClick={() => quantity < 10 && setQuantity(quantity + 1)}
                      className="w-8 h-8 border border-gray-300 bg-white rounded text-lg font-bold hover:bg-gray-100"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Payment Methods */}
                <div className="mb-4">
                  <label className="text-xs font-semibold text-gray-600 uppercase mb-4 block">
                    {t('PAYMENT METHOD', language)}
                  </label>

                  <button
                    onClick={() => setSelectedPaymentMethod('apple')}
                    className={`w-full p-4.5 border-2 rounded-3xl flex items-center gap-3.5 mb-3.5 transition-all ${
                      selectedPaymentMethod === 'apple'
                        ? 'border-black bg-gray-50 shadow-md'
                        : 'border-black bg-white shadow-sm hover:shadow-lg'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="w-8 h-8 flex-shrink-0">
                      <path
                        d="M17.05 13.5c-.02-.82.16-1.62.49-2.34-1.36-2.05-3.64-3.38-6.2-3.38-4.13 0-7.5 3.37-7.5 7.5 0 4.14 3.37 7.5 7.5 7.5 2.56 0 4.84-1.3 6.2-3.28-.33-.72-.51-1.52-.49-2.34 0-.09 0-.18.02-.27-.67.37-1.43.58-2.23.58-2.46 0-4.46-2-4.46-4.46s2-4.46 4.46-4.46c.8 0 1.56.21 2.23.58-.02-.09-.02-.18-.02-.27z"
                        fill="currentColor"
                      />
                    </svg>
                    <div className="text-left">
                      <div className="font-semibold text-black">Apple Pay</div>
                      <div className="text-sm text-gray-600">{t('Fast, secure payment', language)}</div>
                    </div>
                  </button>

                  <button
                    onClick={() => setSelectedPaymentMethod('google')}
                    className={`w-full p-4.5 border-2 rounded-3xl flex items-center gap-3.5 transition-all ${
                      selectedPaymentMethod === 'google'
                        ? 'border-black bg-gray-50 shadow-md'
                        : 'border-black bg-white shadow-sm hover:shadow-lg'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="w-8 h-8 flex-shrink-0">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                    <div className="text-left">
                      <div className="font-semibold text-black">Google Pay</div>
                      <div className="text-sm text-gray-600">{t('Quick checkout', language)}</div>
                    </div>
                  </button>
                </div>

                <button
                  onClick={goToCheckout}
                  className="w-full mt-6 py-3 bg-[#16735b] text-white rounded-lg font-semibold hover:bg-[#0d5847]"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* Checkout Page */}
          {currentPage === 'checkout' && (
            <div className="flex flex-col flex-1 overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b border-gray-200">
                <div className="font-semibold text-lg text-[#16735b]">EdgeForge</div>
                <div className="flex gap-0 border border-gray-300 rounded-lg">
                  <button
                    onClick={() => handleLanguageChange('en')}
                    className={`px-2.5 py-1 text-xs font-semibold ${language === 'en' ? 'bg-[#16735b] text-white' : 'bg-transparent text-gray-700'}`}
                  >
                    EN
                  </button>
                  <button
                    onClick={() => handleLanguageChange('es')}
                    className={`px-2.5 py-1 text-xs font-semibold ${language === 'es' ? 'bg-[#16735b] text-white' : 'bg-transparent text-gray-700'}`}
                  >
                    ES
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                <h1 className="text-2xl font-semibold mb-4">{t('Order Summary', language)}</h1>

                <div className="bg-[#fafaf8] p-4 rounded-lg mb-6">
                  <div className="flex justify-between mb-3 text-sm">
                    <span>{t('Laser Engraved Walnut Plaque', language)}</span>
                    <span>$49.99</span>
                  </div>
                  <div className="flex justify-between font-semibold border-t border-gray-300 pt-3">
                    <span>{t(`Qty: ${quantity}`, language)}</span>
                    <span>${total}</span>
                  </div>
                </div>

                <div className="mb-4">
                  <label className="text-xs font-semibold text-gray-600 uppercase mb-3 block">
                    {t('Shipping Address', language)}
                  </label>

                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium mb-1 block">{t('Full Name', language)}</label>
                      <input
                        type="text"
                        defaultValue="John Doe"
                        className="w-full border border-gray-300 rounded-lg p-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium mb-1 block">{t('Email', language)}</label>
                      <input
                        type="email"
                        defaultValue="john@example.com"
                        className="w-full border border-gray-300 rounded-lg p-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium mb-1 block">{t('Address', language)}</label>
                      <input
                        type="text"
                        defaultValue="123 Main Street"
                        className="w-full border border-gray-300 rounded-lg p-3 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-sm font-medium mb-1 block">{t('City', language)}</label>
                        <input
                          type="text"
                          defaultValue="New York"
                          className="w-full border border-gray-300 rounded-lg p-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium mb-1 block">{t('ZIP', language)}</label>
                        <input
                          type="text"
                          defaultValue="10001"
                          className="w-full border border-gray-300 rounded-lg p-3 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={handlePayNow}
                  className="w-full py-3 mt-6 bg-[#16735b] text-white rounded-lg font-semibold hover:bg-[#0d5847]"
                >
                  {t('Pay $49.99', language)}
                </button>
                <button onClick={() => setCurrentPage('product')} className="w-full mt-3 text-gray-600 hover:text-black text-sm">
                  {t('← Back', language)}
                </button>
              </div>
            </div>
          )}

          {/* Confirmation Page */}
          {currentPage === 'confirmation' && (
            <div className="flex flex-col flex-1 overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b border-gray-200">
                <div className="font-semibold text-lg text-[#16735b]">EdgeForge</div>
                <div className="flex gap-0 border border-gray-300 rounded-lg">
                  <button
                    onClick={() => handleLanguageChange('en')}
                    className={`px-2.5 py-1 text-xs font-semibold ${language === 'en' ? 'bg-[#16735b] text-white' : 'bg-transparent text-gray-700'}`}
                  >
                    EN
                  </button>
                  <button
                    onClick={() => handleLanguageChange('es')}
                    className={`px-2.5 py-1 text-xs font-semibold ${language === 'es' ? 'bg-[#16735b] text-white' : 'bg-transparent text-gray-700'}`}
                  >
                    ES
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 flex flex-col items-center justify-center">
                <div className="text-6xl mb-4">✓</div>
                <div className="text-center text-green-700 font-medium mb-6">
                  {t('Order confirmed! Your purchase was successful.', language)}
                </div>

                <h1 className="text-2xl font-semibold text-center mb-6">{t('Thank You!', language)}</h1>

                <div className="bg-[#fafaf8] p-4 rounded-lg mb-6 w-full">
                  <div className="flex justify-between mb-3 text-sm">
                    <span>{t('Order Number:', language)}</span>
                    <strong>{orderNumber}</strong>
                  </div>
                  <div className="flex justify-between mb-3 text-sm">
                    <span>{t('Amount:', language)}</span>
                    <strong>${total}</strong>
                  </div>
                  <div className="flex justify-between text-sm border-t border-gray-300 pt-3">
                    <span>{t('Payment Method:', language)}</span>
                    <span>{selectedPaymentMethod === 'apple' ? 'Apple Pay' : 'Google Pay'}</span>
                  </div>
                </div>

                <p className="text-center text-sm text-gray-600 mb-6">
                  {t('A confirmation has been sent to your email. Your order will be ready soon.', language)}
                </p>

                <button
                  onClick={restartDemo}
                  className="w-full py-3 bg-[#16735b] text-white rounded-lg font-semibold hover:bg-[#0d5847]"
                >
                  {t('Start Over', language)}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
