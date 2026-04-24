import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import { configDotenv } from 'dotenv'


import { PrismaPg } from "@prisma/adapter-pg";
import pkg from '@prisma/client'
import { parse } from 'node:path';

import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: "Token não fornecido" });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ message: "Token inválido" });
        }
        req.user = user;
        next();
    });
};
// Esta linha deve vir ANTES de app.use(express.json()) e das rotas
configDotenv()
const app = express()
app.use(cors({
    origin: '*', // Em desenvolvimento aceita qualquer origem
}));
app.use(express.json())
app.use(morgan("dev"))

const { PrismaClient } = pkg

const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL })
})

let movies = [
    { id: 1, title: "Inception", year: 2010 },
    { id: 2, title: "Interstellar", year: 2014 }
];

let tasks = [
    { id: 1, title: "Aprender Node.js", completed: false, priority: "high" },
    { id: 2, title: "Fazer exercícios", completed: true, priority: "medium" }
];


// Movies

app.get('/movies', async (req, res) => {
    try {
        const allMovies = await prisma.movie.findMany();
        res.status(200).json({
            message: "Sucesso ao acessar a lista do banco de dados",
            movies: allMovies
        });
    } catch (error) {
        res.status(500).json({ message: "Erro ao buscar filmes no banco" });
    }
});

app.get('/movies/:id', (req, res) => {

    const {
        id
    } = req.params
    console.log(id)

    if (!id) {
        return res.status(404).json({ message: "Não foi adicionado nenhum ID aos parâmetros" })
    }

    const movie = movies.find((movie) => movie.id == id)

    if (!movie) {
        return res.status(404).json({ message: "Não foi achado nenhum filme com este ID" })
    }

    res.status(200).json({ message: "sucesso ao acessar a rota de get movies", movie })
})

app.post('/movies', (req, res) => {

    const moviesLenght = movies.length

    const {
        title,
        year
    } = req.body

    if (!title || !year) {
        res.status(404).json({ message: "Insira o titulo do filme e o ano de lançamento" })
    }

    const newMovie = {
        id: moviesLenght + 1,
        title,
        year
    }

    movies.push(newMovie)

    res.status(200).json({ message: "Sucesso ao adicionar filme novo", movies: movies })
})

app.put('/movies/:id', (req, res) => {

    const { id } = req.params
    const { title, year } = req.body

    const movieToEdit = movies.filter(movie => movie.id == id)

    if (title) {
        movieToEdit[0].title = title
    }
    if (year) {
        movieToEdit[0].year = year
    }

    if (!title && !year) {
        return res.status(404).json({ message: "Nenhum dado foi passado para que a edição fosse realizada" })
    }

    res.status(200).json({ message: `Sucesso ao editar o filme de id ${id}`, updatedMoviesList: movies })
})

app.delete('/movies/:id', (req, res) => {

    const { id } = req.params

    const movieToDelete = movies.filter(movie => movie.id == id)

    movies = movies.filter(movies => movies.id != movieToDelete[0].id)

    res.status(200).json({ message: "sucesso ao acessar a rota de delete", updatedMoviesList: movies })
})

//TASKS

app.get('/tasks', (req, res) => {

    const { completed } = req.query

    if (completed == undefined) {
        return res.status(200).json(tasks)
    }

    const isCompleted = completed === 'true'

    const tasksList = tasks.filter(task => task.completed === isCompleted)

    res.status(200).json(tasksList)
})

app.get('/tasks/stats', (req, res) => {
    let completedTasks = 0
    let pendentTasks = 0

    tasks.forEach(task => {
        if (task.completed) {
            completedTasks++
        }
    })

    tasks.forEach(task => {
        if (task.completed === false) {
            pendentTasks++
        }
    })

    res.status(200).json({
        message: "Sucesso ao buscar status gerais das tarefas",
        tasksList: {
            totalTasks: tasks.length,
            completedTasks: completedTasks,
            pendentTasks: pendentTasks
        }
    })
})

app.get('/tasks/:id', (req, res) => {

    const {
        id
    } = req.params

    if (!id) {
        return res.status(404).json({ message: "Nenhum ID foi fornecido nos parâmetros" })
    }

    const task = tasks.find((task) => task.id == id)

    if (!task) {
        return res.status(404).json({ message: "Não foi achado nenhuma task com este ID" })
    }

    res.status(200).json({ message: "Sucesso ao buscar tarefa", task })
})

app.post('/tasks', (req, res) => {

    const tasksLenght = tasks.length

    const {
        title,
        priority = "medium"
    } = req.body

    if (!title) {
        return res.status(400).json({ message: "Por favor, insira o titulo da task" })
    }

    if (priority && priority != "low" && priority != "medium" && priority != "high") {
        return res.status(400).json({ message: "Por favor, insira uma prioridade válida (low, medium ou high)." })
    }

    const newTask = {
        id: tasksLenght + 1,
        title,
        completed: false,
        priority
    }

    tasks.push(newTask)

    res.status(201).json({ message: "Sucesso ao adicionar task nova", task: newTask })
})

app.put('/tasks/:id', (req, res) => {

    const { id } = req.params
    const { title, priority } = req.body

    const taskToEdit = tasks.filter(task => task.id == id)

    if (title) {
        taskToEdit[0].title = title
    }
    if (priority) {
        taskToEdit[0].priority = priority
    }

    if (!title && !priority) {
        return res.status(404).json({ message: "Nenhum dado foi passado para que a edição fosse realizada" })
    }

    res.status(200).json({ message: `Sucesso ao editar o filme de id ${id}`, updatedTasks: tasks })
})

app.patch('/tasks/:id/toggle', (req, res) => {

    const { id } = req.params

    if (!id) return res.status(404).json({ message: "Forneça um ID" })

    const taskToEdit = tasks.filter(task => task.id == id)

    if (taskToEdit.length == 0) return res.status.json({ message: "Não foi encontrada nenhuma task com esse ID." })

    taskToEdit[0].completed = !taskToEdit[0].completed

    res.status(200).json({ message: `Sucesso ao editar o task de id ${id}`, updatedTask: taskToEdit[0] })
})

app.delete('/tasks/:id', (req, res) => {

    const { id } = req.params

    if (!id) return res.status(404).json({ message: "Forneça um ID" })

    const taskToDelete = tasks.filter(task => task.id == id)

    if (taskToDelete.length == 0) return res.status(404).json({ message: "Não foi encontrada nenhuma task com esse ID." })

    tasks = tasks.filter(tasks => tasks.id != taskToDelete[0].id)

    res.status(200).json({ message: "Sucesso ao deletar tarefa", updatedTasks: tasks })
})


const port = process.env.SERVER_PORT || 3000

app.listen(port, () => {
    console.log("Servidor a rodar na porta.", port)
})


// Tasks com prisma




app.get('/prisma/tasks', authenticateToken, async (req, res) => {

    const { completed } = req.query
    
    
    if (completed == undefined) {
        const tasksList = await prisma.task.findMany()
        return res.status(200).json({ message: "Sucesso ao acessar a lista de tarefas", tasks: tasksList })
    } else {
        const isCompleted = completed === 'true'

        const tasksList = await prisma.task.findMany({
            where: {
                completed: isCompleted
            }
        })
        return res.status(200).json({ message: "Sucesso ao acessar a lista de tarefas", tasks: tasksList })
    }
})



app.get('/prisma/tasks/:id', authenticateToken, async (req, res) => {

    const { id } = req.params // "3"
    const parsedId = parseInt(id) // 3

    if (!id) return res.status(404).json({ message: "Forneça um ID" })

    const task = await prisma.task.findUnique({
        where: {
            id: parsedId 
        }
    })

    if (!task) return res.status(404).json({ message: "Não foi encontrada nenhuma task com esse ID." })

    res.status(200).json({ message: `Sucesso ao acessar a task de id ${id}`, task })
})





app.post('/prisma/tasks', authenticateToken, async (req, res) => {

    const { title, priority } = req.body

    if (!title || !priority) {
        return res.status(404).json({ message: "Por favor, insira o titulo da task e o sua prioridade" })
    }

    if (priority != "low" && priority != "medium" && priority != "high") {
        return res.status(404).json({ message: "Por favor, insira uma prioridade válida (low, medium ou high)." })
    }

    const newTask = await prisma.task.create({
        data: {
            title,
            priority
        }
    })

    res.status(200).json({ message: "Sucesso ao adicionar task nova", task: newTask })
})



app.put('/prisma/tasks/:id', authenticateToken, async (req, res) => {

    const { id } = req.params
    const parsedId = parseInt(id)
    const { title, priority } = req.body

    const taskToEdit = await prisma.task.findUnique({
        where: {
            id: parsedId
        }
    })

    if (!taskToEdit) return res.status(404).json({ message: "Não foi encontrada nenhuma task com esse ID." })

    const updatedTask = await prisma.task.update({
        where: {
            id: parsedId
        },
        data: {
            title,
            priority
        }
    })

    res.status(200).json({ message: `Sucesso ao editar a task de id ${id}`, task: updatedTask })
})

app.patch('/prisma/tasks/:id/toggle', authenticateToken, async (req, res) => {

    const { id } = req.params
    const parsedId = parseInt(id)

    if (!id) return res.status(404).json({ message: "Forneça um ID" })

    const taskToEdit = await prisma.task.findUnique({
        where: {
            id: parsedId
        }
    })

    if (!taskToEdit) return res.status(404).json({ message: "Não foi encontrada nenhuma task com esse ID." })

    const updatedTask = await prisma.task.update({
        where: {
            id: parsedId
        },
        data: {
            completed: !taskToEdit.completed
        }
    })

    res.status(200).json({ message: `Sucesso ao editar a task de id ${id}`, task: updatedTask })
})


app.delete('/prisma/tasks/:id', authenticateToken, async (req, res) => {

    const { id } = req.params
    const parsedId = parseInt(id)

    if (!id) return res.status(404).json({ message: "Forneça um ID" })

    const taskToDelete = await prisma.task.findUnique({
        where: {
            id: parsedId
        }
    })

    if (!taskToDelete) return res.status(404).json({ message: "Não foi encontrada nenhuma task com esse ID." })

    await prisma.task.delete({
        where: {
            id : parsedId
        }
    })

    res.status(200).json({ message: "Sucesso ao deletar tarefa", task: taskToDelete })
})


app.get("/users/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const user = users.find((u) => u.id === id);

    if (!user) {
        return res.status(404).json({ message: "Utilizador não encontrado" });
    }

    res.status(200).json({ data: user });
});

app.post("/auth/signup", async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ message: "Campos 'name', 'email' e 'password' são obrigatórios" });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
        return res.status(409).json({ message: "Email já registado" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
        data: { name, email, password: hashedPassword },
    });

    res.status(201).json({
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
    });
});

app.post("/auth/signin", async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: "Campos 'email' e 'password' são obrigatórios" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
        return res.status(401).json({ message: "Credenciais inválidas" });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
        return res.status(401).json({ message: "Credenciais inválidas" });
    }

    const token = jwt.sign(
        { id: user.id, email: user.email },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );

    res.status(200).json({ token });
});

app.get("/auth/profile", authenticateToken, async (req, res) => {
    const user = await prisma.user.findUnique({ 
        where: { id: req.user.id },
        select: { id: true, name: true, email: true }
    });
    
    if (!user) {
        return res.status(404).json({ message: "Utilizador não encontrado" });
    }

    res.status(200).json(user);
});


export default prisma;
