import React from 'react'
import { createRoot } from 'react-dom/client'
import { ApolloClient, InMemoryCache, ApolloProvider, HttpLink } from '@apollo/client'
import App from './App.jsx'
import './styles.css'

const client = new ApolloClient({
  link: new HttpLink({ uri: import.meta.env.VITE_GRAPHQL_URL || 'http://localhost:8000/graphql' }),
  cache: new InMemoryCache(),
})

createRoot(document.getElementById('root')).render(
  <React.StrictMode><ApolloProvider client={client}><App /></ApolloProvider></React.StrictMode>
)
